import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { diffRepo, kitFiles, syncRepo } from "../scripts/casework-shared.mjs";

test("共用正本包含檢查測試與核心檔案，不含說明文件", () => {
  const files = kitFiles();
  for (const f of [
    "tests/casework-shared.test.mjs",
    "src/utils/documentStore.ts",
    "src/hooks/useDocumentStore.ts",
    "src/styles/global.css",
    ".github/workflows/check.yml",
  ])
    assert.ok(files.includes(f), f);
  assert.ok(!files.includes("README.md"));
});

test("共用檔不寫死任何單一工具的名稱或網址", () => {
  for (const f of kitFiles()) {
    if (f.endsWith(".yml") || f === "LICENSE") continue;
    const text = readFileSync(
      new URL(`../shared/casework-react/${f}`, import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(
      text,
      /quote\.donglinphoto|scope\.donglinphoto|payment\.donglinphoto|donglinphoto-(quote|scope|payment)/,
      f,
    );
  }
});

test("同步後一致；改了複本會被偵測到", () => {
  const repo = mkdtempSync(join(tmpdir(), "casework-"));
  writeFileSync(join(repo, "package.json"), "{}");
  assert.ok(diffRepo(repo).length > 0);
  const n = syncRepo(repo);
  assert.equal(n, kitFiles().length);
  assert.deepEqual(diffRepo(repo), []);
  const manifest = JSON.parse(
    readFileSync(join(repo, "casework-shared.json"), "utf8"),
  );
  assert.equal(Object.keys(manifest.files).length, n);
  writeFileSync(join(repo, "src/main.tsx"), "// 被單獨改過\n");
  assert.deepEqual(diffRepo(repo), ["src/main.tsx"]);
});
