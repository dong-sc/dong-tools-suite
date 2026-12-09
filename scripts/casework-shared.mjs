#!/usr/bin/env node
/*
 * Casework 共用檔同步與檢查（報價、範圍、請款三個 React 工具）。
 * 正本在 shared/casework-react/，說明見該資料夾的 README.md。
 *
 *   node scripts/casework-shared.mjs sync  [repo 路徑…]   複製正本到各 repo，更新 casework-shared.json
 *   node scripts/casework-shared.mjs check [repo 路徑…]   只比對，有不同就列出並以代碼 1 結束
 *
 * 沒給路徑時，預設是放在 dong-tools-suite 旁邊的三個 repo。
 */
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const KIT = resolve(here, "../shared/casework-react");
export const DEFAULT_REPOS = [
  "simple-quote-generator",
  "simple-scope-confirmation-generator",
  "simple-payment-request-generator",
].map((name) => resolve(here, "../..", name));
const MANIFEST = "casework-shared.json";
const SKIP = new Set(["README.md"]);

const sha = (file) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

/** 正本裡所有要同步的檔案（相對路徑，含 .github 這類隱藏資料夾） */
export function kitFiles(dir = KIT) {
  const out = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name !== ".DS_Store") out.push(relative(dir, full));
    }
  };
  walk(dir);
  return out
    .filter((f) => !SKIP.has(f))
    .map((f) => f.split("\\").join("/"))
    .sort();
}

/** 回傳某個 repo 跟正本不一樣的檔案 */
export function diffRepo(repo, kit = KIT) {
  return kitFiles(kit).filter((f) => {
    const target = join(repo, f);
    return !existsSync(target) || sha(target) !== sha(join(kit, f));
  });
}

export function syncRepo(repo, kit = KIT) {
  const files = {};
  for (const f of kitFiles(kit)) {
    const target = join(repo, f);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(kit, f), target);
    files[f] = sha(target);
  }
  const manifest = {
    note: "Casework 共用檔清單，由 dong-tools-suite 的 npm run casework:sync 產生。這些檔案不要在這個 repo 直接改。",
    source:
      "https://github.com/dong-sc/dong-tools-suite/tree/main/shared/casework-react",
    files,
  };
  writeFileSync(join(repo, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`);
  return Object.keys(files).length;
}

function main() {
  const [command, ...args] = process.argv.slice(2);
  const repos = args.length ? args.map((a) => resolve(a)) : DEFAULT_REPOS;
  if (command !== "sync" && command !== "check") {
    console.error(
      "用法：node scripts/casework-shared.mjs sync|check [repo 路徑…]",
    );
    process.exit(2);
  }
  let failed = false;
  for (const repo of repos) {
    if (!existsSync(join(repo, "package.json"))) {
      console.error(`找不到 repo：${repo}`);
      failed = true;
      continue;
    }
    if (command === "sync") {
      const n = syncRepo(repo);
      console.log(`已同步 ${n} 個檔案 → ${repo}`);
    } else {
      const diff = diffRepo(repo);
      if (diff.length) {
        failed = true;
        console.log(`✗ ${repo}\n  ${diff.join("\n  ")}`);
      } else console.log(`✓ ${repo}`);
    }
  }
  if (failed) process.exit(1);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
