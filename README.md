# Dong Tools

Dong Lin Photo 在日常工作中慢慢做出來的工具入口。

## 本機開發

```bash
npm install
npm run dev
```

送出變更前請執行：

```bash
npm run lint
npm run build
npm run format
```

## 新增工具

首頁由 `src/data/tools.ts` 驅動。新增已上線的工具時，更新該檔案即可，不需要修改卡片版面。

## 放單頁 HTML

獨立的 HTML 頁面都放在這個子網域，一頁一個資料夾，不另開子網域：

1. 新增 `public/<英文名稱>/index.html`，圖片和其他檔案放同一個資料夾，用相對路徑引用。
2. 合併到 `main` 後，網址就是 `https://tools.donglinphoto.com/<英文名稱>/`。
3. 只想用連結開、不想被搜尋到的頁面，在 `<head>` 加 `<meta name="robots" content="noindex">`，不要放進 `src/data/tools.ts` 和 `public/sitemap.xml`。

這個 repo 是公開的，不要放客戶資料或私人照片。目前的例子是 `public/pose-cards/`（婚禮姿勢牌）。

## 部署

合併到 `main` 後，GitHub Actions 會建置並部署 `dist` 到 GitHub Pages。正式網域為 `tools.donglinphoto.com`。

`npm run build` 會在 Vite 建置後，用相同的 React 元件預先輸出首頁 HTML。工具資料仍以 `src/data/tools.ts` 為唯一來源；即使尚未執行 JavaScript，也能讀取用途與工具連結，不需要伺服器執行環境。

## 授權

© 2026 Dong Lin Photo，保留所有權利。原始碼公開僅供閱覽，未經書面同意不得複製、修改、散布或商用。詳見 [LICENSE](LICENSE)。
