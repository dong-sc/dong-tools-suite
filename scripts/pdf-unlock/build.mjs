// 產生 public/pdf-unlock/index.html：把 qpdf.cjs 與 gzip 後的 qpdf.wasm 內嵌成單一 HTML，
// 線上與離線（雙擊開啟）都能用，不載入任何外部資源。
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const template = readFileSync(join(here, "template.html"), "utf8");
const qpdfJs = readFileSync(join(here, "vendor", "qpdf.cjs"), "utf8");
const zipJs = readFileSync(join(here, "zip.js"), "utf8");
const wasmGz = readFileSync(join(here, "vendor", "qpdf.wasm.gz")).toString(
  "base64",
);

if (/<\/script/i.test(qpdfJs)) throw new Error("qpdf.cjs contains </script>");

const html = template
  .replace("__QPDF_WASM_GZ_BASE64__", () => wasmGz)
  .replace("__QPDF_JS__", () => qpdfJs.trim())
  .replace("__ZIP_JS__", () => zipJs.trim());

const outDir = join(root, "public", "pdf-unlock");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "index.html"), html);
console.log(
  `public/pdf-unlock/index.html ${(html.length / 1024).toFixed(0)} KB`,
);
