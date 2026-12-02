# Casework 系列：介面與操作規範

六個工具（01 報價、02 確認範圍、03 請款、04 領據、05 勞報單、06 交通報帳）分屬不同 repo 與技術，但要讓使用者覺得是同一套。這份文件是唯一依據；各 repo 照抄，不另行發揮。

識別資料（名稱、識別色、步驟）仍以 `src/data/tools.ts` 為準。

## 1. 設計 token

每個工具在自己的全域 CSS 開頭放這段，只改 `--tool` 與 `--tool-soft` 兩行（值取自 `tools.ts` 的 `identity.color` / `identity.background`）。不要在元件裡寫死色碼。

```css
:root {
  color-scheme: light;
  /* 每個工具只改這兩行 */
  --tool: #856536;
  --tool-soft: #f3ede1;

  --ink: #22241f;
  --muted: #6a6c63;
  --faint: #8f9186;
  --line: #e2e2da;
  --line-strong: #c9cabf;
  --paper: #f6f6f1;
  --surface: #ffffff;
  --soft: #f0f0e8;
  --primary: #23261f;
  --primary-hover: #10120e;
  --focus: #9a9c8a;
  --warn-bg: #f7f2e2;
  --warn-line: #e2d6ad;
  --warn-ink: #7a6436;
  --bad: #93483b;
  --ok: #56703f;

  --radius: 7px;
  --radius-panel: 10px;
  --max: 1240px;
  --gutter: 26px;

  font-family:
    -apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC",
    "Microsoft JhengHei", sans-serif;
  font-size: 15px;
  line-height: 1.6;
  color: var(--ink);
  background: var(--paper);
}
@media (max-width: 760px) {
  :root {
    --gutter: 16px;
  }
}
```

- 只用淺色。深色模式之後整個系列一起做，單一工具不先做。
- 斷點只用兩個：`1020px`（並排改窄）與 `760px`（單欄、手機）。
- 版心：`max-width: var(--max); margin: 0 auto; padding: 0 var(--gutter);`。品牌列、系列列、內容三者同寬。
- 識別色只用在：工具圖示、hero 的工具名、步驟編號、目前所在的系列點。主按鈕、連結、焦點框都不用識別色。

## 2. 頁面骨架

由上而下，固定順序：

1. **品牌列** `.dong-tools-bar`（既有，不改內容；內層寬度改為 `var(--max)`）。兩個連結都 `target="_blank" rel="noopener"`，並附螢幕閱讀器提示「（另開新分頁）」。
2. **系列列**（`/casework/series.js` 自動產生）。
3. **Hero**
   ```html
   <header class="cw-hero">
     <p class="cw-tool">
       <img src="…/logo.svg" alt="" width="28" height="28" /><span>Quote</span>
     </p>
     <h1>報價單製作</h1>
     <p class="cw-lead">
       整理服務項目、費用與報價條件，列印或另存 PDF 給客戶。
     </p>
     <ol class="cw-flow">
       <li><b>01</b>填寫雙方資料</li>
       <li><b>02</b>列出項目與金額</li>
       <li><b>03</b>檢查、列印</li>
     </ol>
   </header>
   ```
   - `.cw-tool`：圖示 28px＋英文工具名，13px、600、顏色 `--tool`。
   - `h1`：中文名稱，不加「工具」。32px（手機 26px）、700、letter-spacing .02em。不加副標語 span。
   - `.cw-lead`：一句話，14px、`--muted`、max-width 640px。
   - `.cw-flow`：三步，12px、`--muted`；編號 `<b>` 11px、`--tool`。
   - 不放 eyebrow、不放「建議使用電腦版」、不放其他工具的捷徑選單（系列列已經有了）。
4. **隱私提醒** `.cw-privacy`（見 §4）。
5. **工具列** `.cw-toolbar`：一個 panel。左邊放文件操作（新增、開啟、清空這份）或狀態訊息；右邊放匯出類操作，主按鈕（列印／輸出）一律在最右側。手機直排時主按鈕排第一。
6. **工作區**：各工具自己的內容（表單＋預覽、清單＋編輯、PDF 畫布）。
7. **下一步卡** `<div data-casework-next></div>`：列印或輸出成功後呼叫 `window.DongCasework?.showNext()`。
8. **使用說明** `.tool-guide-content`：一般區塊，不收合整區；常見問題用 `<details>`。
9. **頁尾** `.cw-footer`：
   ```html
   <footer class="cw-footer">
     <p>
       試算與格式僅供參考，最終內容以雙方確認為準。本工具不構成法律或稅務意見。
     </p>
     <div>
       <span class="cw-save" role="status">已保存在這個瀏覽器</span
       ><button class="quiet danger">清除此工具的本機紀錄</button>
     </div>
     <p class="visitor-counter" hidden></p>
   </footer>
   ```
   既有的支持／作者推廣區塊可以保留，放在使用說明與頁尾之間。

## 3. 元件

**按鈕**（只有四種）：

| class     | 用途                         | 樣式                       |
| --------- | ---------------------------- | -------------------------- |
| `primary` | 每個畫面最多一顆：列印／輸出 | `--primary` 底、白字       |
| （預設）  | 一般操作                     | 白底、`--line` 邊框        |
| `quiet`   | 次要、刪除、移除             | 透明底無邊框、`--muted` 字 |
| `danger`  | 搭配 quiet，用於刪除／清除   | 字色 `--bad`               |

尺寸：高度 42px、padding 8px 14px、13px、600、`border-radius: var(--radius)`。`small`：34px、12px。焦點：`outline: 3px solid var(--focus); outline-offset: 3px`。hover：預設按鈕底色 `--soft`；primary 改 `--primary-hover`。

**輸入框**：高度 42px、字 16px（避免 iOS 放大）、邊框 `--line-strong`、圓角 `--radius`、背景白。label 在上方，12px `--muted`，必填加紅色 `*`。

**Panel**：白底、`1px solid var(--line)`、`border-radius: var(--radius-panel)`、padding 20px（手機 16px）。不加陰影。

**提示框** `.cw-note`：`--warn-bg` 底、`--warn-line` 邊框、`--warn-ink` 標題、13px。只用在需要使用者注意的地方（隱私、錯誤、已鎖定）。

## 4. 隱私提醒

所有工具同一個元件，預設展開第一行、其餘收在 `<details>`：

```html
<section class="cw-privacy" aria-label="資料處理說明">
  <p>
    <b>資料只存在這台裝置的瀏覽器，不會上傳。</b
    >不用登入；換裝置或清除瀏覽器資料就會消失，重要內容請匯出備份。
  </p>
  <details>
    <summary>資料怎麼處理、要注意什麼</summary>
    …各工具補充…
  </details>
</section>
```

樣式：左側 2px `--line-strong` 直線、padding-left 12px、13px。

處理身分證、銀行帳號或證件影像的工具（領據）加上 `is-sensitive`：改成 `--warn-bg` 底、`--warn-line` 邊框、圓角 `--radius-panel`、padding 14px 18px，`<details open>` 預設展開，內容放個資法提醒與免責聲明。

## 5. 用語

| 動作                       | 統一用語                                     | 不要再用                                        |
| -------------------------- | -------------------------------------------- | ----------------------------------------------- |
| 列印                       | 列印／另存 PDF                               | 列印領據、列印 / 另存 PDF、輸出（PDF 填寫除外） |
| 下載填好的 PDF（PDF 填寫） | 輸出 PDF                                     | 下載                                            |
| 新文件                     | 新增〇〇                                     | 建立、開新                                      |
| 複製文件                   | 複製成新〇〇                                 | 複製                                            |
| 匯出／匯入 JSON            | 匯出備份／匯入備份                           | 下載資料、讀取                                  |
| 清除全部本機資料           | 清除此工具的本機紀錄（頁尾，一定要 confirm） | 清空表單、重設                                  |
| 清空目前文件               | 清空這份〇〇（要 confirm）                   | 清除                                            |
| 鎖定                       | 標記已開立／已送出；解除為「恢復編輯」       | 標記已送件、恢復整理                            |
| 隱私                       | 資料只存在這台裝置的瀏覽器                   | 本機保存、僅儲存在你的瀏覽器                    |

語氣：直接、平實、不用表情符號、不用驚嘆號。按鈕前的箭頭符號（↓ ↑ ＋）只用在匯出、匯入、新增。

刪除與清除一律 `confirm()`，訊息寫清楚會失去什麼、能不能復原。

## 6. 列印文件

- A4 直式，`@page { size: A4 portrait; margin: 0 }`，內距 20mm 18mm 14mm，於隔離的 iframe 或只印預覽區。
- 標題：置中，宋體（`"Songti TC","Noto Serif TC","Noto Serif CJK TC",PMingLiU,serif`）、25pt、700，字距 .6em（兩字）或 .3em（三字以上），下方 1mm 雙線。不放英文小標。
- 編號放標題列右下，8.5pt `#555`。
- 內文 10pt 系統黑體；表格只用水平線（表頭下 .35mm 黑線、列間 .2mm 灰線）；金額欄靠右、等寬數字。
- 合計區靠右、寬 90mm，最後一列粗體、上細線下雙線。
- 雙方資料、簽章用格線表格（外框 .35mm、內線 .2mm `#9a9a9a`、標籤格 `#f3f3ef` 底）。
- 日期一律民國：本文用「中華民國 115 年 12 月 2 日」；表頭等小欄位用「115 年 12 月 2 日」。不再出現 `2026-12-02`。
- 頁尾 7.5pt `#666`，放用途或法律提醒，`margin-top: auto` 貼齊頁底。

民國日期 helper（各 repo 自備一份，行為一致）：

```js
function rocDate(iso, long = false) {
  const [y, m, d] = iso.split("-").map(Number);
  const s = `${y - 1911} 年 ${m} 月 ${d} 日`;
  return long ? `中華民國 ${s}` : s;
}
```

## 7. 第二階段（之後再做）

- 每個工具都能存多份文件（清單＋編輯），並支援匯出／匯入備份。
- 領據、交通費加上即時預覽。
- 全系列深色模式。
