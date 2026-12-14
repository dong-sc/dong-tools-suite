// PDF Unlock：確認單檔 HTML 與 build 結果一致、內嵌的 qpdf 能解開各種加密。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync, deflateRawSync } from "node:zlib";
import vm from "node:vm";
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
    .replace("__QPDF_JS__", () => qpdfJs)
    .replace("__ZIP_JS__", () =>
      readFileSync("scripts/pdf-unlock/zip.js", "utf8").trim(),
    );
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

// zip.js 是瀏覽器腳本；在 Node 用同一份程式碼測讀寫
const zipCtx = vm.createContext({
  TextDecoder,
  TextEncoder,
  Blob,
  Response,
  DecompressionStream,
  Uint8Array,
  Uint32Array,
  DataView,
});
vm.runInContext(readFileSync("scripts/pdf-unlock/zip.js", "utf8"), zipCtx);
const { readZip, makeZip, crc32 } = zipCtx;

test("zip round-trip keeps folders and UTF-8 names", async () => {
  const pdf = readFileSync(join(fixtures, "aes256.pdf"));
  const files = [
    { path: "加密對帳單/玉山銀行/2026-01.pdf", bytes: new Uint8Array(pdf) },
    { path: "加密對帳單/說明.pdf", bytes: new Uint8Array([1, 2, 3]) },
  ];
  const zip = makeZip(files, new Date(2026, 11, 14));
  const back = await readZip(zip);
  assert.deepEqual(
    Array.from(back, (f) => f.path),
    files.map((f) => f.path),
  );
  assert.deepEqual(Buffer.from(back[0].bytes), pdf);
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

// 手工組一個 deflate 的 zip（模擬 Mac／Windows 內建壓縮），含 __MACOSX 與資料夾項目
function deflateZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data, utf8 = true } of entries) {
    const nameBuf = Buffer.isBuffer(name) ? name : Buffer.from(name);
    const comp = data ? deflateRawSync(data) : Buffer.alloc(0);
    const flag = utf8 ? 0x800 : 0;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(flag, 6);
    lh.writeUInt16LE(data ? 8 : 0, 8);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt16LE(nameBuf.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(flag, 8);
    ch.writeUInt16LE(data ? 8 : 0, 10);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE(offset, 42);
    locals.push(lh, nameBuf, comp);
    centrals.push(ch, nameBuf);
    offset += 30 + nameBuf.length + comp.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...locals, cd, end]));
}

test("reads deflate zips, skips junk, decodes Big5 names", async () => {
  const pdf = readFileSync(join(fixtures, "rc4_40.pdf"));
  const big5 = Buffer.from([0xa4, 0x40, 0xa4, 0xeb, 0x2e, 0x70, 0x64, 0x66]); // 一月.pdf
  const zip = deflateZip([
    { name: "對帳單/", data: null },
    { name: "對帳單/a.pdf", data: pdf },
    { name: "__MACOSX/對帳單/._a.pdf", data: Buffer.from("x") },
    { name: big5, data: pdf, utf8: false },
  ]);
  const files = await readZip(zip);
  assert.deepEqual(
    Array.from(files, (f) => f.path),
    ["對帳單/a.pdf", "一月.pdf"],
  );
  assert.deepEqual(Buffer.from(files[0].bytes), pdf);
  const { out } = await decrypt(files[1].bytes, "1234");
  assert.ok(out);
});

// 日期候選邏輯（從 template.html 擷取純函式測試）
const tpl = readFileSync("scripts/pdf-unlock/template.html", "utf8");
function extractFn(name) {
  const re = new RegExp("function " + name + "\\([^)]*\\) \\{");
  const start = tpl.search(re);
  let depth = 0,
    i = tpl.indexOf("{", start);
  for (let j = i; j < tpl.length; j++) {
    if (tpl[j] === "{") depth++;
    else if (tpl[j] === "}" && --depth === 0) return tpl.slice(start, j + 1);
  }
}
const dateCtx = vm.createContext({ Date });
vm.runInContext(
  [
    "function ymd(d){return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')}",
    "function baseName(p){return p.split('/').pop()}",
    extractFn("datesFromName"),
    extractFn("dateCandidates"),
  ].join("\n"),
  dateCtx,
);

test("datesFromName finds valid 8-digit dates in filename", () => {
  assert.deepEqual(
    [...dateCtx.datesFromName("票證_20261120.pdf")],
    ["20261120"],
  );
  assert.deepEqual([...dateCtx.datesFromName("對帳單_202699.pdf")], []);
  assert.deepEqual([...dateCtx.datesFromName("x20261301.pdf")], []); // 月份 13 不算
});

test("dateCandidates centers on the anchor and includes it", () => {
  const anchor = new Date(2026, 10, 20); // 2026-11-20
  const cands = [...dateCtx.dateCandidates(anchor, 120)];
  assert.equal(cands[0], "20261120");
  assert.ok(cands.includes("20261101"));
  assert.ok(cands.includes("20261210"));
  // 往前展開不會超過今天
  const recent = new Date();
  recent.setDate(recent.getDate() - 5);
  const todayStr = dateCtx.ymd(new Date());
  assert.ok(
    [...dateCtx.dateCandidates(recent, 60)].every((d) => d <= todayStr),
  );
});
