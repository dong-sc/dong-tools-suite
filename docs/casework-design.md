# Casework 系列：介面與操作規範

六個工具（01 報價、02 確認範圍、03 請款、04 領據、05 勞報單、06 交通報帳）分屬不同 repo 與技術，但要讓使用者覺得是同一套。這份文件是唯一依據；各 repo 照抄，不另行發揮。

識別資料（名稱、識別色、步驟）仍以 `src/data/tools.ts` 為準。

## 1. 設計 token

每個工具在自己的全域 CSS 開頭放這段，只改 `--tool` 與 `--tool-soft` 兩行（值取自 `tools.ts` 的 `identity.color` / `identity.background`）。不要在元件裡寫死色碼。

```css
:root {
  color-scheme: light dark;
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
  --on-primary: #ffffff;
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

- 淺色為預設，深色依系統設定自動切換（見 §8）。主按鈕文字一律用 `--on-primary`，不要寫死 `#fff`。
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

## 7. 文件清單與備份（第二階段）

適用：報價、範圍確認、請款、領據、交通費。PDF 填寫一次只處理一份 PDF，不做清單，只做 §7.4 的備份。

### 7.1 版面

```
[工具列：＋ 新增〇〇 · 複製成新〇〇 ｜ ↓ 匯出備份 · ↑ 匯入備份 · 列印／另存 PDF]
[清單 200px][編輯區 minmax(0,1fr)][即時預覽 minmax(0,46%)]
```

- 清單欄 `.cw-list`：panel，標題「我的〇〇」（12px `--muted`）。每列一顆按鈕，`aria-pressed` 標示目前文件：
  - 第一行：日期（民國短格式 `115/12/2`）＋狀態（`整理中`／`可列印`／`已送出`，11px）。
  - 第二行：對象名稱（客戶、支付單位；空白時「未填〇〇」），13px，單行省略。
  - 第三行：金額（有金額的工具）11px `--muted`。
  - 依日期新到舊排序。
- 寬度 ≤ 1180px：預覽移到編輯區下方（仍即時更新）。≤ 760px：清單變成橫向捲動列，放在編輯區上方。
- 工具列的「複製成新〇〇」與編輯區標題旁的「刪除」都只作用於目前文件。刪除一定 `confirm()`，訊息含文件名稱。
- 沒有任何文件時，編輯區顯示空狀態：「從一份〇〇開始」＋「＋ 新增〇〇」按鈕；預覽欄隱藏。

### 7.2 新增與沿用

- 新增文件時，**我方資料**（報價方／服務提供者／請款方的名稱、聯絡資訊、Logo、匯款帳戶）自動沿用最近一份文件；客戶、項目、金額、日期（改今天）、編號清空。
- 「複製成新〇〇」：整份複製，日期改今天、編號清空、狀態回到整理中。

### 7.3 狀態與鎖定

- 每份文件有 `sent` 布林值。按鈕「標記已送出」（領據為「標記已開立」）需 `confirm()`；標記後表單 `fieldset disabled`，並顯示提示框「已標記送出。修改前請先按『恢復編輯』」。
- 列印不等於送出；列印按鈕在鎖定時仍可用。

### 7.3.1 開始清單與按住刪除

- 第一份文件上方顯示開始清單（`StartChecklist`）：填我方資料、填對象、輸出 PDF 三步與進度環。三步做完或按「略過」後不再出現；有兩份以上文件時也不顯示。只在 localStorage 記一個 `<storageKey>:started` 旗標。
- 刪除改為按住約一秒（`HoldButton`），底色填滿後直接刪除，不跳確認視窗。鍵盤與輔助工具仍走原本的確認視窗。

### 7.3.2 收款狀態（請款單）

- 請款單多一個 `paidDate` 欄位（已收款日期，空字串＝未收款），在 adapter 的 `payment` 設定；報價與範圍不設定，畫面不變。
- 狀態：整理中 → 送出後「待收款」→ 過了付款期限（請款日期＋付款期限天數）顯示「逾期」→ 按「標記收款」變「已收款」。清單與編輯區標題都顯示。
- 收款切換在已送出（鎖定）時也能按；再按一次改回未收款。複製成新文件時清空。收款狀態不出現在列印文件上。

### 7.4 儲存與備份

- localStorage key：`dong-tools:<tool>:v2`；格式
  `{ format: "dong-tools-<tool>", version: 2, revision, activeId, documents: [...] }`
  （領據、交通費維持既有 key 與格式，不遷移）。
- **遷移**：第一次載入時，若新 key 不存在而舊 key（例如 `simple-quote-generator.quote-data`）存在，把舊的單份文件轉成 `documents[0]`。舊 key 保留不刪，下一個版本再清。遷移要有測試。
- 跨分頁衝突偵測沿用現有做法（比對 revision／原始字串）。
- **匯出備份**：`↓ 匯出備份`，下載 `<中文工具名>-備份-YYYY-MM-DD.json`，內容同 localStorage 格式（含 Logo、簽名影像的 data URL）。含身分證字號、帳號或簽名影像時先 `confirm()` 提醒妥善保存。
- **匯入備份**：`↑ 匯入備份`，選 JSON → 驗證格式（format、version、欄位型別、大小上限 5 MB）→ `confirm("加入 N 份新〇〇？M 份已存在，會略過。")` → 只加入 id 不重複的文件。格式錯誤顯示提示框，不改動現有資料。
- PDF 填寫：備份內容為「常用資料＋圖片」，格式 `{ format: "dong-tools-fill", version: 1, fields: [...], images: [...] }`；匯入時同名欄位略過、圖片依內容雜湊去重。
- 頁尾「清除此工具的本機紀錄」清除 v2 與舊 key。

### 7.5 即時預覽

- 預覽用與列印**同一份 HTML／元件**，放在 `.cw-preview` panel 內，以 `transform: scale()` 縮放成欄寬，保持 A4 比例；多頁時直向排列、頁間 12px。
- 純 HTML 工具（領據、交通費）用 `<iframe srcdoc>` 隔離樣式，與列印共用 `PRINT_CSS`；輸入停止 250ms 後更新（debounce）。
- 預覽紙張一律白底黑字，不跟深色模式切換。
- 缺必填欄位時，預覽照常顯示（空白處留白），列印按鈕才擋。

## 8. 深色模式（第二階段）

- 依 `prefers-color-scheme: dark` 自動切換，不另做切換鈕。
- 在 §1 的 `:root` 之後加：

```css
@media (prefers-color-scheme: dark) {
  :root {
    --ink: #e7e7e1;
    --muted: #a5a79d;
    --faint: #7f8178;
    --line: #33352f;
    --line-strong: #4a4c45;
    --paper: #151613;
    --surface: #1d1f1b;
    --soft: #262823;
    --primary: #ecece6;
    --primary-hover: #ffffff;
    --on-primary: #151613;
    --focus: #8c8e7f;
    --warn-bg: #29251a;
    --warn-line: #4b4227;
    --warn-ink: #e1c98d;
    --bad: #e2917f;
    --ok: #9fc28c;
    /* 識別色提亮，各工具只改這兩行 */
    --tool: #c9a46a;
    --tool-soft: #2a241b;
  }
}
```

- 深色識別色：報價 `#c9a46a`／`#2a241b`、範圍 `#8fb596`／`#1d2620`、請款 `#d29a88`／`#2b201c`、領據 `#b3bb7f`／`#23251a`、勞報單 `#a3abd4`／`#1f2130`、交通 `#8fb8bb`／`#1b2526`。
- 輸入框、select、textarea 用 `--surface` 底、`--ink` 字；`input::placeholder` 用 `--faint`。
- 圖片（Logo、簽名、證件）預覽框維持白底，避免透明 PNG 看不見。
- 列印、預覽紙張、品牌列不變。系列列（`casework-runtime.js`）同步支援深色。
- 不可出現寫死的淺色背景（`white`、`#fff`、`#fafaf6` 等）；用 token。

## 9. 付款方模式（領據）

付款單位沒有自己的格式時，可以用領據工具做好文件，再交給執行者填個資。

- 頁首切換「我是領款人，自己開／我是付款方，做好交給執行者填」。付款方模式隱藏受領人資料與證件上傳，第 4 步改成「輸出給執行者」。
- 文件格式：`領據` 或 `勞務報酬單`，內容與計算相同，只換標題、開頭句與「此致／給付單位」。
- 輸出的是**可填寫 PDF**：版面用內嵌字型畫好；姓名、身分證字號、戶籍地址、電話、電子郵件、銀行、分行、帳號、戶名是 AcroForm 文字欄位（淡藍底，Tab 依序移動）。簽名與證件影本不做成欄位，交給 PDF 程式的簽名、插入圖片功能，或列印後黏貼。
- 有扣繳試算時（所得類別不是「不扣繳」），受領人資料表下方加「受領人聲明」：所得人身分是單選（`payee.residency`：境內居住者／非居住者），免扣補充保費是勾選框（`payee.nhiExempt`，試算已設為免扣時不顯示）。下方一行灰字說明試算用了哪個假設，並註明勾選與試算不同時以付款單位重新核算為準。
- 欄位字型用 PDF 預設（Helvetica），並設 `NeedAppearances`，由各家 PDF 程式自行套中文字型。已實測 macOS 預覽程式可輸入中文、存檔後重開仍在。
- 模式與「PDF 版附上填寫工具網址」存在 `dong-tools:receipt:payer:v1`，不含個資，不進備份；「清除此工具的本機紀錄」一併清除。
- 元件只在按下輸出時載入（`public/receipt/vendor/`，約 5 MB，之後由瀏覽器快取）：
  - `pdf-lib.min.js`、`fontkit.umd.min.js`：產生 PDF。
  - `hb-subset.wasm`（harfbuzzjs）：把字型子集化成只含用到的字。不用 fontkit 的子集化，它會讓部分中文字消失。子集化時拿掉 GSUB／GPOS 等排版表，否則會換成異體字形、數字間距錯亂。
  - `NotoSansTC-Regular-cp950.ttf.gz`：Noto Sans TC 可變字型取 wght 400，子集化成 CP950（Big5）字集後 gzip。伺服器若自動解壓，程式會看檔頭判斷，不會重複解壓。
  - 授權見同資料夾 `LICENSES.txt`。
- 另一個輸出是 **Word（.docx）**，為主要按鈕：Word、Pages、Google 文件都能開，照片直接拖曳或貼進附件頁的虛線框（框會隨照片長高），Mac 用戶不必找 PDF 程式。`wordDoc()` 手寫 OOXML，再用 `zipStore()` 包成不壓縮的 ZIP，不載入任何元件。
  - 只指定 Arial，中文字型交給各程式預設；不用 Microsoft JhengHei、MS Gothic，也不用勾選框內容控制項，否則 Pages 打開會跳遺失字體與「不支援格式組件」警告。勾選項目是文字 ☐，說明請執行者改成 ■。
  - 分頁用 `<w:br w:type="page"/>`；附件框是虛線框表格列，高度設 `atLeast`。
- 領款人模式也能下載 Word：受領人資料直接填好，選填欄位沒填就不印（比照列印）；簽名影像放進簽章欄；證件與存摺影本先壓浮水印再嵌入，只有上傳的才放，沒有影本就沒有附件頁。
- 付款方的 Word 與 PDF 不寫「影本請加註…他用無效」，也不印回傳對象；附件框的標籤放在框外，框內留空。
- 可填寫 PDF 可加一行 PDF 填寫工具的網址（`payer.fillLink`，預設開），告訴執行者用它放身分證、存摺照片與簽名圖。Word 版不加這行。
- 收到回傳的 PDF 時，付款方要自己核對金額與事由；PDF 表單無法防止修改，畫面上要寫明，不假裝能防竄改。

### 匯款帳戶欄位

- 銀行用 `<datalist>` 選單：內建常用金融機構 3 碼代碼（`BANKS`），打代碼、全名或簡稱（郵局、中信）都找得到。離開欄位時整理成「代碼 名稱」存檔，例如 `700 中華郵政`；認不出來的（農會、信用合作社）原樣保留。
- 文件上印成「中華郵政（700）」，付款方不用再查代碼。
- 分行選填、手打，不做選單：分行數量多又常變動，需要分行代碼的單位看存摺封面即可。
- 帳號只留數字，輸入時去掉空格與 `-`；印出時每 4 碼空一格。
- 只提醒、不擋：銀行沒有代碼、郵局帳號不是 14 碼、一般帳號不在 10～16 碼。不做帳號檢查碼，各銀行算法不同且不公開。
- 付款方模式的空白格標籤改為「銀行及代碼」，提示執行者寫上代碼。

## 10. 檔名規則

目標：使用者存下來的檔案不用再改名，就能直接寄給客戶或付款單位、放進資料夾也能照時間排好。

- 文件（PDF、Excel）：`文件類型_對象_案名_日期`，例：`請款單_某某公司_年會活動攝影_2026-12-04.pdf`。空的部分整段省略，不留 `__`。
- 日期一律 `YYYY-MM-DD`（文件本身的日期，不是今天）：檔名照字母排序就會照時間排序。文件內文仍用民國年。
- 同一份文件的 PDF 與 Excel 用同一個主檔名，只差副檔名。
- 交給對方填的檔案結尾加 `_待填`；Fill 填好的檔案用原檔名加 `_已填`（保留付款單位原本的命名）。
- 備份：`工具名_備份_YYYY-MM-DD.json`，原始資料 `工具名_原始資料_YYYY-MM-DD.json`。
- 沒有對象的輸出（Layout）：`作品集_YYYY-MM-DD_HHmm`，同一天多次輸出不會變成 `(1)`、`(2)`。
- 每段去掉 `\ / : * ? " < > |` 與換行，空白縮成一個，最長 40 字。
- 用列印另存 PDF 的工具（Casework 01–04、06），列印期間把頁面標題換成檔名，結束後還原；瀏覽器另存 PDF 的預設檔名取自頁面標題。

## 10.5 搜尋與 AI 助理（SEO／AEO）

- 目的：讓用工具的人有機會認識 Dong Lin Photo。結構化資料裡每個工具的 `author`、`publisher` 都指向 `https://donglinphoto.com/#organization`，與攝影網站首頁的 Organization 是同一個實體。
- 建置時由 `scripts/structured-data.mjs` 產生，不手寫第二份：
  - 總站：`WebSite` ＋ 工具 `ItemList` ＋ 作者，資料來自 `tools.ts`。
  - 本站工具頁：`WebApplication`（免費、作者）＋ `FAQPage`。FAQ 直接讀頁面使用說明裡的 `<details>`，改說明就會跟著變。
  - `dist/llms.txt`：給 AI 助理讀的網站摘要，含 Casework 順序與作者連結。
- 每個工具的常見問題最後一題是「這個工具是誰做的？要付費嗎？」，回答免費並連到 donglinphoto.com。語氣維持平實，不寫成廣告。
- 輸出的文件（PDF、Word）不放任何推廣內容。

## 10.6 共用程式（01 報價、02 範圍、03 請款）

- 三個 React 工具共用的元件、儲存、樣式、設定與 workflow，正本放在本 repo 的 `shared/casework-react/`；各 repo 裡的是複本，清單記在各自的 `casework-shared.json`。
- 改共用檔：改正本 → `npm run casework:sync`（預設同步到放在旁邊的三個 repo）→ 三個 repo 各自測試、開 PR。步驟見 `shared/casework-react/README.md`。
- 各工具不同的地方只放在 `src/tool.config.ts`（id、名稱、網址、分享與計數文字）和 `src/styles/tool.css`（識別色）。共用檔裡不寫死任何一個工具的名稱或網址。
- 防呆：各 repo 的 `tests/casework-shared.test.mjs` 擋住單獨修改；本 repo 的「Casework 共用檔檢查」workflow 每週一比對 GitHub 上三個 repo。

## 11. 之後再考慮

- 手動切換深淺色。
- 跨裝置同步（需要伺服器，目前不做）。
