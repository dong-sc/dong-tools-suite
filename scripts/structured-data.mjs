// 結構化資料（schema.org JSON-LD）與 llms.txt：建置時從 tools.ts 與頁面上看得到的常見問題產生，
// 讓搜尋引擎與 AI 助理知道每個工具是什麼、免費、由 Dong Lin Photo 製作。
// 不另寫一份文字：常見問題直接讀頁面上的 <details>，避免兩邊內容不一致。

export const SITE = "https://tools.donglinphoto.com/";

/** 作者實體：與 donglinphoto.com 首頁的 Organization 用同一個 @id，搜尋引擎會把兩邊視為同一個品牌。 */
export const organization = (author) => ({
  "@type": "Organization",
  "@id": `${author.home}/#organization`,
  name: author.name,
  alternateName: "楊東霖攝影",
  url: author.home,
});

const free = { "@type": "Offer", price: "0", priceCurrency: "TWD" };

const decode = (s) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** 讀頁面使用說明裡的 <details><summary>問題</summary><p>答案</p></details>。 */
export function faqFromHTML(html) {
  const guide = /<section class="tool-guide-content"[\s\S]*?<\/section>/.exec(
    html,
  );
  if (!guide) return [];
  return [
    ...guide[0].matchAll(
      /<details><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g,
    ),
  ].map(([, q, a]) => ({ q: decode(q), a: decode(a) }));
}

/** 工具頁：WebApplication（免費、作者、所屬網站）＋ FAQPage。 */
export function toolGraph(tool, author, faq) {
  const url = tool.href;
  const graph = [
    {
      "@type": "WebApplication",
      "@id": `${url}#app`,
      name: tool.label,
      alternateName: `${tool.name} · Dong Tools`,
      url,
      description: tool.description,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "zh-Hant-TW",
      isAccessibleForFree: true,
      offers: free,
      author: { "@id": `${author.home}/#organization` },
      publisher: { "@id": `${author.home}/#organization` },
      isPartOf: { "@id": `${SITE}#website` },
    },
    organization(author),
  ];
  if (faq.length)
    graph.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      mainEntity: faq.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  return { "@context": "https://schema.org", "@graph": graph };
}

/** 總站：WebSite ＋ 工具清單（ItemList）＋ 作者。 */
export function hubGraph(tools, author) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE}#website`,
        name: "Dong Tools",
        url: SITE,
        inLanguage: "zh-Hant-TW",
        description:
          "Dong Lin Photo 免費提供的接案文件與照片工具：報價單、服務範圍確認、請款單、領據與勞報單、PDF 填寫、交通費報帳與照片排版。",
        publisher: { "@id": `${author.home}/#organization` },
      },
      organization(author),
      {
        "@type": "ItemList",
        "@id": `${SITE}#tools`,
        name: "Dong Tools 工具清單",
        itemListElement: tools.map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "WebApplication",
            name: t.label,
            url: t.href,
            description: t.description,
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            isAccessibleForFree: true,
            offers: free,
            author: { "@id": `${author.home}/#organization` },
          },
        })),
      },
    ],
  };
}

/** JSON 放進 <script> 前把 < 轉義，避免內容提前結束標籤。 */
export const jsonLdScript = (data) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

/** 取代頁面裡第一個 JSON-LD 區塊；沒有就加在 </head> 前。 */
export function replaceJsonLd(html, data) {
  const tag = jsonLdScript(data);
  const re = /<script type="application\/ld\+json">[\s\S]*?<\/script>/;
  return re.test(html)
    ? html.replace(re, () => tag)
    : html.replace("</head>", () => `${tag}\n</head>`);
}

/** llms.txt：給 AI 助理讀的網站摘要（https://llmstxt.org/）。 */
export function llmsTxt(tools, casework, author) {
  const line = (t) =>
    `- [${t.label}](${t.href})：${t.description}${t.series ? ` 適用：${t.series.when}。（Casework ${String(t.series.step).padStart(2, "0")}）` : ""}`;
  const series = tools
    .filter((t) => t.series)
    .sort((a, b) => a.series.step - b.series.step);
  const others = tools.filter((t) => !t.series);
  return `# Dong Tools

> ${author.name}（楊東霖攝影）免費提供的接案文件與照片工具。全部在瀏覽器裡執行，不需註冊，資料不會上傳。

Dong Tools 由台北的活動攝影師 ${author.name} 製作。${author.body}

## ${casework.name}：${casework.tagline}

${casework.description}

${series.map(line).join("\n")}

## 其他工具

${others.map(line).join("\n")}

## 關於作者

- [${author.name}](${author.home})：${author.services}攝影
- [作品集](${author.works})
- [預約與詢價](${author.booking})
`;
}
