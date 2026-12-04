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
const context = vm.createContext({ Blob, structuredClone });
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
  const out = receiptHTML(
    r,
    null,
    "",
    {},
    { blank: true, docType: "labor", contact: "王小姐" },
  );
  assert.match(out, /勞務報酬單/);
  assert.match(out, /給付單位/);
  assert.equal(out.match(/class="fill"/g).length, 9);
  assert.match(out, /填好後請回傳給：王小姐/);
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
      const bytes = await fillablePDF(PDFLib, fontkit, (t) => hbSubset(wasm, new Uint8Array(fontBytes), t), r, { docType: "receipt", contact: "王小姐" });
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
