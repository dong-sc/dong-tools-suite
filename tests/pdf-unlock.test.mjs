// PDF Unlock：確認單檔 HTML 與 build 結果一致、內嵌的 qpdf 能解開各種加密。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeFileSync, mkdtempSync } from "node:fs";

const require = createRequire(import.meta.url);
const html = readFileSync("public/pdf-unlock/index.html", "utf8");
const fixtures = "tests/fixtures/pdf-unlock";

const embedded = html.match(
  /<script id="qpdf-wasm" type="application\/octet-stream">([^<]+)<\/script>/,
)[1];
const wasm = gunzipSync(Buffer.from(embedded.trim(), "base64"));
const wasmPath = join(mkdtempSync(join(tmpdir(), "pdf-unlock-")), "qpdf.wasm");
writeFileSync(wasmPath, wasm);
const createQpdf = require("../scripts/pdf-unlock/vendor/qpdf.cjs");

async function qpdf(args, input) {
  const m = await createQpdf({
    locateFile: () => wasmPath,
    print: () => {},
    printErr: () => {},
  });
  m.FS.writeFile("/in.pdf", input);
  let code;
  try {
    code = m.callMain(args);
  } catch (e) {
    code = e.status;
  }
  // Emscripten 在 Node 會把非 0 結束碼寫進 process.exitCode，測試裡要還原
  process.exitCode = undefined;
  let out = null;
  try {
    out = m.FS.readFile("/out.pdf");
  } catch {
    // 沒有輸出
  }
  return { code, out };
}

const decrypt = (input, pw) =>
  qpdf(
    pw
      ? [`--password=${pw}`, "--decrypt", "/in.pdf", "/out.pdf"]
      : ["--decrypt", "/in.pdf", "/out.pdf"],
    input,
  );

test("built page matches template and vendor files", () => {
  const template = readFileSync("scripts/pdf-unlock/template.html", "utf8");
  const qpdfJs = readFileSync(
    "scripts/pdf-unlock/vendor/qpdf.cjs",
    "utf8",
  ).trim();
  const gz = readFileSync("scripts/pdf-unlock/vendor/qpdf.wasm.gz").toString(
    "base64",
  );
  const expected = template
    .replace("__QPDF_WASM_GZ_BASE64__", () => gz)
    .replace("__QPDF_JS__", () => qpdfJs);
  assert.equal(html, expected, "run node scripts/pdf-unlock/build.mjs");
});

test("page loads nothing from the network", () => {
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=/);
  assert.doesNotMatch(html, /<link[^>]+rel="stylesheet"/);
});

for (const [file, pw] of [
  ["rc4_40.pdf", "1234"],
  ["aes128.pdf", "1234"],
  ["aes256.pdf", "1234"],
  ["zh_pw.pdf", "攝影2026"],
]) {
  test(`decrypts ${file} with the right password only`, async () => {
    const input = readFileSync(join(fixtures, file));
    assert.equal((await decrypt(input, "")).out, null);
    assert.equal((await decrypt(input, "wrong")).out, null);
    const { code, out } = await decrypt(input, pw);
    assert.equal(code, 0);
    assert.doesNotMatch(Buffer.from(out).toString("latin1"), /\/Encrypt/);
    // 展開壓縮串流，確認內容真的解出來
    const qdf = await qpdf(["--qdf", "/in.pdf", "/out.pdf"], out);
    assert.match(Buffer.from(qdf.out).toString("latin1"), /Page 1 secret/);
  });
}

test("owner-only file opens with empty password and loses restrictions", async () => {
  const input = readFileSync(join(fixtures, "owner_only.pdf"));
  assert.equal((await qpdf(["--is-encrypted", "/in.pdf"], input)).code, 0);
  const { out } = await decrypt(input, "");
  assert.doesNotMatch(Buffer.from(out).toString("latin1"), /\/Encrypt/);
});

test("plain file is reported as not encrypted", async () => {
  const input = readFileSync(join(fixtures, "plain.pdf"));
  assert.ok((await decrypt(input, "")).out);
  assert.equal((await qpdf(["--is-encrypted", "/in.pdf"], input)).code, 2);
});

test("fixtures are all present", () => {
  assert.equal(
    readdirSync(fixtures).filter((f) => f.endsWith(".pdf")).length,
    6,
  );
});
