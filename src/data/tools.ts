export type CaseworkStage = "pitch" | "collect" | "claim";

export type CaseworkStep = {
  /** 系列中的編號，從 1 起算 */
  step: number;
  stage: CaseworkStage;
  /** 系列中的動詞名稱，例如「報價」 */
  verb: string;
  /** 什麼時候用 */
  when: string;
  /** 完成後產出的文件 */
  output: string;
  /** 完成後可以接的下一步工具 id；有兩個時代表擇一 */
  next: string[];
};

/** Casework：一個案子從報價到報帳會用到的工具系列 */
export const casework = {
  name: "Casework",
  tagline: "一個案子，從報價到報帳。",
  description:
    "接案時會用到的六份文件，照編號往下做就不會漏。04 和 05 看付款單位有沒有給格式：沒給就用 04 自己做，給了就用 05 填；06 有交通費時再用。",
  stages: [
    { id: "pitch", label: "談案" },
    { id: "collect", label: "收款" },
    { id: "claim", label: "報帳" },
  ] satisfies { id: CaseworkStage; label: string }[],
};

/** 作者的攝影服務：各工具裡的 Dong Lin Photo 區塊都從這裡取文字與連結（不放進輸出的文件）。 */
export const author = {
  name: "Dong Lin Photo",
  home: "https://donglinphoto.com",
  works: "https://donglinphoto.com/works",
  booking: "https://donglinphoto.com/booking",
  services: "活動、舞台與記者會",
  title: "做這些工具的人，平常在拍照。",
  body: "主要拍活動、舞台與記者會現場。報價、請款這些事重複久了，就順手寫成工具，把麻煩處理掉，剩下的時間拿去把照片拍好。",
};

/**
 * 聯盟（合作）連結：只放一條純文字連結，不載入任何追蹤程式。
 * 出現在工具的完成提示或頁尾作者區塊，旁邊標「合作連結」。連結來源見 docs/affiliate-links.md。
 */
export type Affiliate = {
  /** 連結文字，品牌名放最前面 */
  text: string;
  href: string;
};

const hahow: Affiliate = {
  text: "Hahow 好學校：接案、設計與行銷線上課",
  href: "https://product.mchannles.com/3bJzP",
};

/** 首頁頁尾的合作連結 */
export const hubAffiliate: Affiliate = {
  text: "ANKER：外拍、出差用的行動電源與充電器",
  href: "https://whitehippo.net/3bJzQ",
};

export type Tool = {
  id: string;
  name: string;
  label: string;
  description: string;
  href: string;
  identity: {
    logo: string;
    thumbnail: string;
    color: string;
    background: string;
    purpose: string;
  };
  category: "create" | "business";
  featured?: boolean;
  /** 屬於 Casework 系列時填寫；首頁區塊、各工具內的系列列都由這裡產生 */
  series?: CaseworkStep;
  /** 該工具在 Abacus 上的計數 namespace，頁尾的總使用次數由這些加總而來 */
  counterNamespace?: string;
  /** 合作連結，見 Affiliate */
  affiliate?: Affiliate;
};

// Layout 是主打工具（featured），編號 00。
// 有 series 的工具組成 Casework 系列，依 step 編號；其餘工具列在「其他工具」。
export const tools: Tool[] = [
  {
    id: "layout",
    identity: {
      logo: "/identity/layout/logo.svg",
      thumbnail: "/identity/layout/thumbnail.png",
      color: "#345B80",
      background: "#E9EFF5",
      purpose: "照片自動排版、IG 無縫輪播",
    },
    name: "Layout",
    label: "照片自動排版與 IG 無縫輪播",
    description: "放入照片，自動建立版面，也能手動調整並輸出常用格式。",
    href: "https://layout.donglinphoto.com",
    category: "create",
    counterNamespace: "donglinphoto-layout-tool",
    featured: true,
  },
  {
    id: "quote",
    identity: {
      logo: "/identity/quote/logo.svg",
      thumbnail: "/identity/quote/thumbnail.png",
      color: "#856536",
      background: "#F3EDE1",
      purpose: "製作報價單、列印 PDF",
    },
    name: "Quote",
    label: "報價單製作",
    description: "快速整理服務項目、費用與報價條件。",
    href: "https://quote.donglinphoto.com",
    category: "business",
    counterNamespace: "donglinphoto-quote",
    affiliate: hahow,
    series: {
      step: 1,
      stage: "pitch",
      verb: "報價",
      when: "客戶問價時",
      output: "報價單",
      next: ["scope"],
    },
  },
  {
    id: "scope",
    identity: {
      logo: "/identity/scope/logo.svg",
      thumbnail: "/identity/scope/thumbnail.png",
      color: "#54705A",
      background: "#EAF0E9",
      purpose: "整理服務範圍、交付與修改規則",
    },
    name: "Scope",
    label: "服務範圍確認",
    description: "把拍攝內容與交付共識整理清楚。",
    href: "https://scope.donglinphoto.com",
    category: "business",
    counterNamespace: "donglinphoto-scope",
    affiliate: hahow,
    series: {
      step: 2,
      stage: "pitch",
      verb: "確認範圍",
      when: "接案、開拍之前",
      output: "範圍確認書",
      next: ["payment"],
    },
  },
  {
    id: "payment",
    identity: {
      logo: "/identity/payment/logo.svg",
      thumbnail: "/identity/payment/thumbnail.png",
      color: "#936152",
      background: "#F4EAE5",
      purpose: "製作請款單與匯款資訊",
    },
    name: "Payment",
    label: "請款單製作",
    description: "建立清楚、得體的請款資訊。",
    href: "https://payment.donglinphoto.com",
    category: "business",
    counterNamespace: "donglinphoto-payment",
    affiliate: hahow,
    series: {
      step: 3,
      stage: "collect",
      verb: "請款",
      when: "交件之後",
      output: "請款單",
      next: ["receipt", "fill"],
    },
  },
  {
    id: "receipt",
    identity: {
      logo: "/identity/receipt/logo.svg",
      thumbnail: "/identity/receipt/thumbnail.png",
      color: "#6B7340",
      background: "#EFF0E4",
      purpose: "製作領據或勞務報酬單、試算扣繳與二代健保",
    },
    name: "Receipt",
    label: "領據與勞報單製作",
    description:
      "金額自動轉中文大寫，試算扣繳與補充保費，印出 A4 簽章。付款方也能做好空白單，交給執行者填。",
    href: "https://tools.donglinphoto.com/receipt/",
    category: "business",
    counterNamespace: "donglinphoto-receipt",
    series: {
      step: 4,
      stage: "collect",
      verb: "領據・勞報",
      when: "付款單位沒給格式時",
      output: "領據或勞務報酬單",
      next: ["travel-expense"],
    },
  },
  {
    id: "fill",
    identity: {
      logo: "/identity/fill/logo.svg",
      thumbnail: "/identity/fill/thumbnail.png",
      color: "#626B91",
      background: "#ECEEF5",
      purpose: "在付款單位給的 PDF 上填寫與簽名",
    },
    name: "Fill",
    label: "PDF 填寫",
    description: "在收到的 PDF 上填入資料與簽名，輸出成新檔案。",
    href: "https://simple-pdf.donglinphoto.com",
    category: "business",
    counterNamespace: "donglinphoto-pdf-fill",
    series: {
      step: 5,
      stage: "collect",
      verb: "填寫表單",
      when: "付款單位給了 PDF 時",
      output: "填好簽好的 PDF",
      next: ["travel-expense"],
    },
  },
  {
    id: "travel-expense",
    identity: {
      logo: "/identity/travel-expense/logo.svg",
      thumbnail: "/identity/travel-expense/thumbnail.png",
      color: "#557578",
      background: "#E8F0EF",
      purpose: "列印交通費憑證黏貼單",
    },
    name: "Travel Expense",
    label: "交通費報帳",
    description: "整理活動與交通費用，列印憑證黏貼單與高鐵裁切頁。",
    href: "https://tools.donglinphoto.com/travel-expense/",
    counterNamespace: "donglinphoto-travel-expense",
    affiliate: {
      text: "台灣大車隊 55688：App 叫車，乘車紀錄方便報帳",
      href: "https://www1.gamepark.com.tw/3bJz3",
    },
    category: "business",
    series: {
      step: 6,
      stage: "claim",
      verb: "交通報帳",
      when: "有車資要報帳時",
      output: "憑證黏貼單",
      next: [],
    },
  },
  {
    id: "thsr-upload",
    identity: {
      logo: "/identity/thsr-upload/logo.svg",
      thumbnail: "/identity/thsr-upload/thumbnail.png",
      color: "#746288",
      background: "#F0EBF4",
      purpose: "估算高鐵途中照片上傳時間",
    },
    name: "THSR Upload",
    label: "高鐵上傳安全窗",
    description: "估算高鐵途中照片上傳時間與風險區段。",
    href: "https://tools.donglinphoto.com/thsr-upload/",
    category: "business",
    counterNamespace: "donglinphoto-thsr-upload",
    affiliate: {
      text: "Klook：線上訂高鐵票與交通票券",
      href: "https://igamepark.biz/3bJzN",
    },
  },
  {
    id: "pdf-unlock",
    identity: {
      logo: "/identity/pdf-unlock/logo.svg",
      thumbnail: "/identity/pdf-unlock/thumbnail.png",
      color: "#8B5E7A",
      background: "#F4EAF0",
      purpose: "解開高鐵憑證、帳單等 PDF 密碼",
    },
    name: "PDF Unlock",
    label: "PDF 解除密碼",
    description:
      "高鐵電子憑證、信用卡帳單等加密 PDF，輸入一次密碼，存成免密碼的新檔。",
    href: "https://tools.donglinphoto.com/pdf-unlock/",
    category: "business",
  },
];
