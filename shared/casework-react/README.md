# Casework 共用檔（報價、範圍、請款）

01 報價、02 範圍、03 請款三個 React 工具共用的程式與設定。這裡是唯一的正本；各 repo 裡的同名檔案是複本，不要直接改。

## 改共用檔

1. 在這個資料夾修改。
2. 在 dong-tools-suite 根目錄執行 `npm run casework:sync`，會把檔案複製到旁邊的三個 repo，並更新各 repo 的 `casework-shared.json`。三個 repo 預設放在 dong-tools-suite 旁邊；位置不同時自己指定：`node scripts/casework-shared.mjs sync 路徑1 路徑2 路徑3`。
3. 到三個 repo 各自跑 `npm test && npm run lint && npm run build`，開 PR。

各 repo 的 `tests/casework-shared.test.mjs` 會檢查共用檔有沒有被單獨改過；dong-tools-suite 的「Casework 共用檔檢查」workflow 每週一也會比對一次 GitHub 上的三個 repo，不一致就失敗並寄信通知。

## 各工具自己的部分

不放在這裡、各 repo 自己維護：

- `src/tool.config.ts`：工具 id、英文名、網址、分享文字、計數 namespace 與文案。共用元件都從這裡讀。
- `src/styles/tool.css`：識別色 `--tool`、`--tool-soft`（淺色與深色）。
- 表單、預覽、型別、計算、儲存轉換（`storage.ts`）、說明、`index.html`、`package.json`、`README.md`。

## 新增或移除共用檔

把檔案放進（或移出）這個資料夾，再執行同步。從共用移出的檔案，各 repo 裡的複本會留著，變回各自維護。
