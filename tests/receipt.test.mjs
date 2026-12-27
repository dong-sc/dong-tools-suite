import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import vm from "node:vm";

const html = readFileSync(
  new URL("../public/receipt/index.html", import.meta.url),
  "utf8",
);
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
// Exercise the standalone file's actual pure helpers (everything before app state).
const context = vm.createContext({ Blob, structuredClone, TextEncoder });
vm.runInContext(script.slice(0, script.indexOf("let data=")), context);
const {
  upper,
  idCheck,
  taxIdCheck,
  calc,
  issues,
  validate,
  receiptHTML,
  wmText,
  stored,
  payerIssues,
  wordDoc,
  bankNormalize,
  bankLabel,
  accountLabel,
  digitsOnly,
} = context;

const receipt = (over = {}) => ({
  id: "r1",
  no: "",
  date: "2026-11-23",
  payer: "某某基金會",
  payerTaxId: "",
  reason: "年會活動攝影",
  category: "9A",
  residency: "resident",
  items: [{ id: "i1", desc: "攝影費", kind: "income", amount: "20000" }],
  taxMode: "auto",
  taxManual: "",
  nhiMode: "auto",
  nhiManual: "",
  note: "",
  issued: false,
  ...over,
});
const profile = (over = {}) => ({
  name: "王小明",
  idNo: "A123456789",
  address: "臺北市信義區某路 1 號",
  phone: "",
  email: "",
  bankName: "",
  bankBranch: "",
  account: "",
  accountName: "",
  rememberSensitive: false,
  ...over,
});
const amount = (n, over = {}) =>
  calc(
    receipt({
      items: [{ id: "i", desc: "x", kind: "income", amount: String(n) }],
      ...over,
    }),
  );

test("amounts are written in formal Chinese numerals", () => {
  assert.equal(upper(12000), "壹萬貳仟元整");
  assert.equal(upper(10050), "壹萬零伍拾元整");
  assert.equal(upper(100000), "壹拾萬元整");
  assert.equal(upper(101000), "壹拾萬壹仟元整");
  assert.equal(upper(1000005), "壹佰萬零伍元整");
  assert.equal(upper(100000005), "壹億零伍元整");
  assert.equal(upper(19578), "壹萬玖仟伍佰柒拾捌元整");
  assert.equal(upper(0), "零元整");
});

test("national ID, resident certificate and business number checksums", () => {
  assert.equal(idCheck("A123456789"), "ok");
  assert.equal(idCheck("a123456789"), "ok");
  assert.equal(idCheck("A123456788"), "bad");
  assert.equal(idCheck("A800000014"), "ok");
  assert.equal(idCheck("E12345678"), "other");
  assert.equal(taxIdCheck("22099131"), true);
  assert.equal(taxIdCheck("22099132"), false);
  assert.equal(taxIdCheck("1234567"), false);
});

test("9A withholding starts when tax exceeds NT$2,000", () => {
  assert.equal(amount(20009).tax, 0);
  assert.equal(amount(20010).tax, 2001);
  assert.equal(amount(20000, { residency: "nonresident" }).tax, 4000);
});

test("supplementary NHI premium thresholds", () => {
  assert.equal(amount(19999).nhi, 0);
  assert.equal(amount(20000).nhi, 422);
  assert.equal(amount(29499, { category: "50" }).nhi, 0);
  assert.equal(amount(29500, { category: "50" }).nhi, 622);
  assert.equal(amount(30000, { nhiMode: "exempt" }).nhi, 0);
  assert.equal(amount(30000, { residency: "nonresident" }).nhi, 0);
});

test("part-time salary withholding follows the 115 threshold", () => {
  assert.equal(amount(90500, { category: "50" }).tax, 0);
  assert.equal(amount(90501, { category: "50" }).tax, 4525);
  assert.equal(
    amount(40000, { category: "50", residency: "nonresident" }).tax,
    2400,
  );
});

test("thresholds follow the year of the receipt date", () => {
  const y116 = { category: "50", date: "2027-01-05" };
  assert.equal(amount(30899, y116).nhi, 0);
  assert.equal(amount(30900, y116).nhi, 652);
  assert.equal(amount(30000, { category: "50", date: "2026-12-31" }).nhi, 633);
  assert.equal(amount(90501, y116).tax, 4525);
  assert.match(amount(90500, y116).taxNote, /116 年度/);
  // Non-resident 6% band is 1.5x the monthly minimum wage: 46,350 from 2027.
  const abroad = { ...y116, residency: "nonresident" };
  assert.equal(amount(46350, abroad).taxRate, "6%");
  assert.equal(amount(46351, abroad).taxRate, "18%");
});

test("years without published thresholds fall back with a reminder", () => {
  const later = receipt({ date: "2028-01-05" });
  assert.equal(calc(later).nhi, 422);
  assert.ok(issues(later, profile()).warn.some((w) => /117 年度/.test(w)));
  assert.ok(payerIssues(later).warn.some((w) => /117 年度/.test(w)));
  assert.ok(!issues(receipt(), profile()).warn.some((w) => /門檻/.test(w)));
});

test("non-resident writing and lecture fees up to NT$5,000 are exempt", () => {
  const abroad = { category: "9B", residency: "nonresident" };
  assert.equal(amount(5000, abroad).tax, 0);
  assert.equal(amount(5001, abroad).tax, 1000);
  assert.equal(amount(5000, { ...abroad, category: "9A" }).tax, 1000);
});

test("pasted amounts keep their value", () => {
  assert.equal(digitsOnly("15,000.00"), "15000");
  assert.equal(digitsOnly("NT$ 15,000"), "15000");
  assert.equal(digitsOnly("１５，０００"), "15000");
  assert.equal(digitsOnly("12345678901"), "123456789");
  assert.equal(digitsOnly("1234-5678", 8), "12345678");
});

test("long receipts flow to a second page instead of being cut", () => {
  const css = script.match(/const PRINT_CSS=`([\s\S]*?)`;/)[1];
  const sheet = css.match(/\.sheet\{([^}]*)\}/)[1];
  assert.match(sheet, /min-height:296\.5mm/);
  assert.doesNotMatch(sheet, /overflow:hidden|(^|;)height:/);
});

test("reimbursed expenses stay outside income", () => {
  const c = calc(
    receipt({
      items: [
        { id: "a", desc: "攝影費", kind: "income", amount: "18000" },
        { id: "b", desc: "高鐵", kind: "expense", amount: "3000" },
      ],
    }),
  );
  assert.equal(c.gross, 21000);
  assert.equal(c.income, 18000);
  assert.equal(c.nhi, 0);
  assert.equal(c.net, 21000);
  const none = calc(receipt({ category: "none" }));
  assert.equal(none.income, 0);
  assert.equal(none.tax + none.nhi, 0);
});

test("manual amounts override the estimate", () => {
  const c = amount(50000, {
    taxMode: "manual",
    taxManual: "1234",
    nhiMode: "manual",
    nhiManual: "0",
  });
  assert.equal(c.tax, 1234);
  assert.equal(c.nhi, 0);
  assert.equal(c.net, 48766);
});

test("required receipt elements are enforced", () => {
  assert.equal(issues(receipt(), profile()).err.length, 0);
  const missing = issues(
    receipt({ payer: "", reason: "" }),
    profile({ idNo: "", address: "" }),
  ).err.join("");
  for (const word of ["支付單位", "受領事由", "身分證字號", "戶籍地址"])
    assert.match(missing, new RegExp(word));
  assert.match(
    issues(receipt(), profile({ accountName: "別人" })).warn.join(""),
    /戶名/,
  );
});

test("printed receipt carries the legal elements and escapes input", () => {
  const out = receiptHTML(
    receipt({ payer: "<b>單位</b>", payerTaxId: "22099131" }),
    profile(),
    "",
  );
  assert.match(out, /新臺幣<\/span><strong[^>]*>貳萬元整/);
  assert.match(out, /年會活動攝影/);
  assert.match(out, /A123456789/);
  assert.match(out, /中華民國　115　年　11　月　23　日/);
  assert.match(out, /&lt;b&gt;單位&lt;\/b&gt;/);
  assert.doesNotMatch(out, /<b><b>/);
  assert.match(out, /22099131/);
});

test("attachments print on their own page with a purpose watermark", () => {
  const plain = receiptHTML(receipt(), profile(), "");
  assert.doesNotMatch(plain, /att-sheet/);
  assert.match(plain, /僅供某某基金會辦理本筆給付/);
  const out = receiptHTML(receipt(), profile(), "", {
    idFront: "data:image/jpeg;base64,AA",
    passbook: "data:image/jpeg;base64,BB",
  });
  assert.match(out, /附件：身分證正面、存摺封面影本/);
  assert.match(out, /class="sheet att-sheet"/);
  assert.match(out, /身分證正面影本/);
  assert.doesNotMatch(out, /身分證反面影本/);
  assert.equal(
    wmText(receipt()),
    "僅供 某某基金會「年會活動攝影」領據使用　他用無效　115.11.23",
  );
});

test("optional payee fields are left off the print", () => {
  const out = receiptHTML(receipt(), profile(), "");
  assert.doesNotMatch(out, /電子郵件|匯款銀行/);
  const full = receiptHTML(
    receipt(),
    profile({ email: "a@b.tw", account: "123", bankName: "700 郵局" }),
    "",
  );
  assert.match(full, /<th>電子郵件<\/th><td colspan="3">a@b.tw/);
  assert.match(full, /rowspan="5"/);
});

test("backups validate and sensitive fields are not stored unless remembered", () => {
  const data = {
    format: "dong-tools-receipt-html",
    version: 1,
    revision: "t",
    profile: profile({ account: "123456789012" }),
    receipts: [receipt()],
  };
  assert.deepEqual(JSON.parse(validate(data)), data);
  const kept = stored(data);
  assert.equal(kept.profile.idNo, "");
  assert.equal(kept.profile.account, "");
  assert.equal(data.profile.idNo, "A123456789");
  data.profile.rememberSensitive = true;
  assert.equal(stored(data).profile.idNo, "A123456789");
  data.receipts[0].items[0].amount = "-5";
  assert.throws(() => validate(data));
});

test("each receipt keeps its own document type; older backups default to 領據", () => {
  const wrap = (receipts) => ({
    format: "dong-tools-receipt-html",
    version: 1,
    revision: "t",
    profile: profile(),
    receipts,
  });
  validate(wrap([receipt(), receipt({ id: "r2", docType: "labor" })]));
  assert.throws(() => validate(wrap([receipt({ docType: "invoice" })])));
  assert.equal(context.newReceipt().docType, "receipt");
  assert.equal(context.newReceipt(null, "labor").docType, "labor");
  assert.equal(context.newReceipt(null, "bogus").docType, "receipt");
});

test("payer mode only needs payer-side fields and prints blank payee cells", () => {
  const r = receipt();
  assert.equal(payerIssues(r).err.length, 0);
  assert.deepEqual(
    issues(r, profile({ name: "", idNo: "" })).err.length > 0,
    true,
  );
  assert.match(payerIssues(receipt({ payer: "" })).err.join(), /支付單位/);
  const out = receiptHTML(r, null, "", {}, { blank: true, docType: "labor" });
  assert.match(out, /勞務報酬單/);
  assert.match(out, /給付單位/);
  assert.equal(out.match(/class="fill"/g).length, 9);
  assert.doesNotMatch(out, /回傳給/);
  assert.match(out, /受領人聲明/);
  assert.equal(out.match(/class="box round"/g).length, 2);
  assert.match(out, /免扣二代健保補充保費資格/);
  assert.match(out, /上方試算以「境內居住者」、需扣補充保費計算/);
  const exempt = receiptHTML(
    receipt({ nhiMode: "exempt" }),
    null,
    "",
    {},
    { blank: true },
  );
  assert.doesNotMatch(exempt, /免扣二代健保補充保費資格/);
  assert.doesNotMatch(
    receiptHTML(receipt({ category: "none" }), null, "", {}, { blank: true }),
    /受領人聲明/,
  );
  assert.match(out, /身分證正面影本/);
  const receiptOut = receiptHTML(
    r,
    null,
    "",
    {},
    { blank: true, docType: "receipt" },
  );
  assert.match(receiptOut, /茲收到/);
  assert.doesNotMatch(receiptOut, /回傳給/);
});

test("fillable PDF has nine empty text fields and the declaration boxes", async () => {
  // pdf-lib 檢查型別時會用 instanceof，所以整套在同一個 vm realm 裡跑。
  const vendor = new URL("../public/receipt/vendor/", import.meta.url);
  const ctx = vm.createContext({
    Blob,
    structuredClone,
    WebAssembly,
    TextEncoder,
    TextDecoder,
    setTimeout,
  });
  ctx.self = ctx;
  vm.runInContext(script.slice(0, script.indexOf("let data=")), ctx);
  vm.runInContext(readFileSync(new URL("pdf-lib.min.js", vendor), "utf8"), ctx);
  vm.runInContext(
    readFileSync(new URL("fontkit.umd.min.js", vendor), "utf8"),
    ctx,
  );
  ctx.wasm = readFileSync(new URL("hb-subset.wasm", vendor));
  ctx.fontBytes = gunzipSync(
    readFileSync(new URL("NotoSansTC-Regular-cp950.ttf.gz", vendor)),
  );
  ctx.r = receipt({
    items: [{ id: "i1", desc: "攝影費", kind: "income", amount: "30000" }],
  });
  const result = await vm.runInContext(
    `(async () => {
      const bytes = await fillablePDF(PDFLib, fontkit, (t) => hbSubset(wasm, new Uint8Array(fontBytes), t), r, { docType: "receipt" });
      const doc = await PDFLib.PDFDocument.load(bytes);
      const fields = doc.getForm().getFields();
      const texts = fields.filter((f) => f instanceof PDFLib.PDFTextField);
      const radio = doc.getForm().getRadioGroup("payee.residency");
      const check = doc.getForm().getCheckBox("payee.nhiExempt");
      return { size: bytes.length, pages: doc.getPageCount(), names: texts.map((f) => f.getName()).join(","), all: fields.length, empty: texts.every((f) => !f.getText()), options: radio.getOptions().join(","), picked: radio.getSelected() ?? "", checked: check.isChecked(), title: doc.getTitle() };
    })()`,
    ctx,
  );
  assert.equal(result.pages, 2);
  assert.equal(
    result.names,
    "payee.name,payee.idNo,payee.address,payee.phone,payee.email,payee.bankName,payee.bankBranch,payee.account,payee.accountName",
  );
  assert.equal(result.empty, true);
  assert.equal(result.all, 11);
  assert.equal(result.options, "resident,nonresident");
  assert.equal(result.picked, "");
  assert.equal(result.checked, false);
  assert.match(result.title, /領據（待受領人填寫）某某基金會/);
  assert.ok(result.size < 200_000, `PDF too large: ${result.size}`);
});

test("payee print can switch to 勞務報酬單 wording", () => {
  const out = receiptHTML(receipt(), profile(), "", {}, { docType: "labor" });
  assert.match(out, /<h1 class="serif">勞務報酬單<\/h1>/);
  assert.match(out, /給付「年會活動攝影」之勞務報酬/);
  assert.match(out, /給付單位<br>/);
  assert.match(out, /本勞務報酬單所載個人資料/);
  assert.doesNotMatch(out, /茲收到/);
  assert.match(receiptHTML(receipt(), profile(), ""), /茲收到/);
  assert.match(wmText(receipt(), "勞務報酬單"), /」勞務報酬單使用/);
});

test("file names follow 類型_對象_案名_日期 and drop empty or unsafe parts", () => {
  assert.equal(
    context.fileName("領據", "某/基金會", "  年會\n攝影 ", "2026-12-04"),
    "領據_某-基金會_年會 攝影_2026-12-04",
  );
  assert.equal(
    context.fileName("勞務報酬單", "", "", "2026-12-04", "待填"),
    "勞務報酬單_2026-12-04_待填",
  );
});

// 讀出 store-only ZIP 的檔案（檢查 CRC），回傳 { 路徑: 文字 }。
const unzipStored = (bytes) => {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (d) => {
    let c = 0xffffffff;
    for (const b of d) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = {};
  let p = 0;
  while (view.getUint32(p, true) === 0x04034b50) {
    assert.equal(view.getUint16(p + 8, true), 0, "stored, not deflated");
    const crc = view.getUint32(p + 14, true);
    const size = view.getUint32(p + 18, true);
    const nameLen = view.getUint16(p + 26, true);
    const extra = view.getUint16(p + 28, true);
    const name = new TextDecoder().decode(
      bytes.subarray(p + 30, p + 30 + nameLen),
    );
    const data = bytes.subarray(
      p + 30 + nameLen + extra,
      p + 30 + nameLen + extra + size,
    );
    assert.equal(crc32(data), crc, `CRC of ${name}`);
    out[name] = new TextDecoder().decode(data);
    p += 30 + nameLen + extra + size;
  }
  assert.equal(
    view.getUint32(p, true),
    0x02014b50,
    "central directory follows",
  );
  return out;
};

test("Word export is a valid docx with fill cells, declarations and an attachment page", () => {
  const bytes = wordDoc(receipt(), { docType: "labor" });
  const files = unzipStored(bytes);
  for (const part of [
    "[Content_Types].xml",
    "_rels/.rels",
    "word/document.xml",
    "word/styles.xml",
    "word/_rels/document.xml.rels",
  ])
    assert.ok(files[part], part);
  const doc = files["word/document.xml"];
  assert.match(doc, /勞務報酬單/);
  assert.doesNotMatch(doc, /回傳給/);
  assert.match(doc, /用 Word、Pages 或 Google 文件打開/);
  assert.match(doc, /受領人聲明/);
  assert.match(doc, /w:type="page"/);
  assert.match(doc, /身分證正面/);
  // 框內不放文字，貼上照片時不會蓋到證件；影本加註只有線上版需要
  assert.doesNotMatch(doc, /把照片拖曳或貼到這裡|他用無效|正本相符/);
  assert.doesNotMatch(doc, /simple-pdf\.donglinphoto\.com/);
  // 只用各平台都有的字，Pages 打開時不跳遺失字體警告
  assert.doesNotMatch(
    doc + files["word/styles.xml"],
    /MS Gothic|JhengHei|w:sdt/,
  );
  const receiptDoc = unzipStored(wordDoc(receipt(), { docType: "receipt" }))[
    "word/document.xml"
  ];
  assert.match(receiptDoc, /茲收到/);
});

test("fillable PDF instructions can point to the Fill tool", () => {
  const withLink = receiptHTML(
    receipt(),
    null,
    "",
    {},
    { blank: true, fillLink: true },
  );
  assert.match(withLink, /simple-pdf\.donglinphoto\.com/);
  const without = receiptHTML(receipt(), null, "", {}, { blank: true });
  assert.doesNotMatch(without, /simple-pdf\.donglinphoto\.com/);
});

test("payee Word export fills in the profile and embeds signature and copies", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
  const img = { bytes: png, w: 800, h: 500, ext: "png" };
  const files = unzipStored(
    wordDoc(receipt(), {
      docType: "receipt",
      profile: profile(),
      images: { sig: img, idFront: img, passbook: img },
    }),
  );
  const doc = files["word/document.xml"];
  assert.match(doc, /王小明/);
  assert.match(doc, /A123456789/);
  assert.doesNotMatch(doc, /淡藍色格子|EEF2FF|受領人聲明|☐/);
  assert.match(doc, /附件：身分證正面、存摺封面影本，見次頁/);
  assert.match(doc, /他用無效/);
  assert.doesNotMatch(doc, /正本相符/);
  assert.doesNotMatch(doc, /身分證反面/);
  assert.equal(doc.match(/<wp:inline/g).length, 3);
  assert.deepEqual(
    Object.keys(files).filter((f) => f.startsWith("word/media/")),
    ["word/media/image1.png", "word/media/image2.png", "word/media/image3.png"],
  );
  assert.equal(
    files["word/_rels/document.xml.rels"].match(/relationships\/image"/g)
      .length,
    3,
  );
  assert.match(files["[Content_Types].xml"], /Extension="png"/);
  // 沒有附件就沒有附件頁
  const plain = unzipStored(
    wordDoc(receipt(), { docType: "receipt", profile: profile() }),
  )["word/document.xml"];
  assert.doesNotMatch(plain, /w:type="page"|見次頁/);
});

test("bank input is tidied to code and name, accounts are grouped for printing", () => {
  assert.equal(bankNormalize("700"), "700 中華郵政");
  assert.equal(bankNormalize("郵局"), "700 中華郵政");
  assert.equal(bankNormalize("中信"), "822 中國信託");
  assert.equal(bankNormalize("臺新"), "812 台新銀行");
  assert.equal(bankNormalize("012 富邦銀行"), "012 台北富邦");
  assert.equal(bankNormalize("某某區農會"), "某某區農會");
  assert.equal(bankNormalize("銀行"), "銀行");
  assert.equal(bankLabel("700 中華郵政"), "中華郵政（700）");
  assert.equal(bankLabel("某某區農會"), "某某區農會");
  assert.equal(accountLabel("0001-2345 678901"), "0001 2345 6789 01");
  const warns = (over) => issues(receipt(), profile(over)).warn.join();
  assert.match(
    warns({ bankName: "某某區農會", account: "12345678901" }),
    /3 碼代碼/,
  );
  assert.match(
    warns({ bankName: "700 中華郵政", account: "1234567" }),
    /郵局帳號應為 14 碼/,
  );
  assert.doesNotMatch(
    warns({ bankName: "700 中華郵政", account: "00012345678901" }),
    /碼/,
  );
  assert.match(
    warns({ bankName: "822 中國信託", account: "12345" }),
    /10～16 碼/,
  );
  const out = receiptHTML(
    receipt(),
    profile({
      bankName: "700 中華郵政",
      bankBranch: "某某分局",
      account: "00012345678901",
    }),
    "",
  );
  assert.match(out, /中華郵政（700） 某某分局/);
  assert.match(out, /0001 2345 6789 01/);
});
