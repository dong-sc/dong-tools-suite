/**
 * Structured data and llms.txt for the hub, both generated from src/data/tools.ts at build time.
 *
 * They tell search engines and AI assistants what each tool does and that Dong Tools is made by
 * Dong Lin Photo, whose site already describes the same organization under ORGANIZATION_ID.
 */
import { HUB } from "./casework-series.mjs";

/** The organization node on donglinphoto.com (its index.html), shared so both sites name one entity. */
export const ORGANIZATION_ID = "https://donglinphoto.com/#organization";

const CATEGORY = {
  create: "MultimediaApplication",
  business: "BusinessApplication",
};

const toolUrl = (href) => (href.endsWith("/") ? href : `${href}/`);

/** Tools in hub order: the featured tool, the Casework series by step, then the rest. */
export function orderedTools(tools) {
  const featured = tools.filter((t) => t.featured);
  const series = tools
    .filter((t) => !t.featured && t.series)
    .sort((a, b) => a.series.step - b.series.step);
  const other = tools.filter((t) => !t.featured && !t.series);
  return [...featured, ...series, ...other];
}

export function buildJsonLd(tools, author) {
  const website = `${HUB}#website`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": website,
        name: "Dong Tools",
        url: HUB,
        inLanguage: "zh-Hant",
        publisher: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "Organization",
        "@id": ORGANIZATION_ID,
        name: author.name,
        url: author.home,
      },
      {
        "@type": "ItemList",
        "@id": `${HUB}#tools`,
        name: "Dong Tools 工具列表",
        itemListElement: orderedTools(tools).map((tool, index) => ({
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "WebApplication",
            "@id": `${toolUrl(tool.href)}#app`,
            name: `${tool.name}｜${tool.label}`,
            description: tool.description,
            url: toolUrl(tool.href),
            applicationCategory: CATEGORY[tool.category],
            operatingSystem: "Web",
            browserRequirements: "需要支援 JavaScript 的瀏覽器",
            inLanguage: "zh-Hant",
            creator: { "@id": ORGANIZATION_ID },
            isPartOf: { "@id": website },
          },
        })),
      },
    ],
  };
}

/** A plain-text map of the hub for AI assistants (https://llmstxt.org). */
export function buildLlmsTxt(tools, casework, author) {
  const line = (tool) =>
    `- [${tool.name}｜${tool.label}](${toolUrl(tool.href)}): ${tool.description}`;
  const featured = tools.filter((t) => t.featured);
  const series = tools
    .filter((t) => t.series)
    .sort((a, b) => a.series.step - b.series.step);
  const other = tools.filter((t) => !t.featured && !t.series);
  const stage = Object.fromEntries(casework.stages.map((s) => [s.id, s.label]));
  return [
    "# Dong Tools",
    "",
    `> 接案與影像工作用的線上工具：照片自動排版、報價單、服務範圍確認、請款單、領據與勞報單、PDF 填寫、交通費報帳等。由 ${author.name}（攝影師楊東霖，${author.home}）製作，介面為繁體中文。`,
    "",
    `${author.body}`,
    "",
    "## 影像工具",
    "",
    ...featured.map(line),
    "",
    `## ${casework.name}：${casework.tagline}`,
    "",
    casework.description,
    "",
    ...series.map(
      (t) =>
        `- ${String(t.series.step).padStart(2, "0")} ${stage[t.series.stage]}・${t.series.verb}（${t.series.when}，產出${t.series.output}）：[${t.name}｜${t.label}](${toolUrl(t.href)}) ${t.description}`,
    ),
    ...(other.length ? ["", "## 其他工具", "", ...other.map(line)] : []),
    "",
    "## 作者",
    "",
    `- [${author.name}](${author.home}): ${author.services}攝影`,
    `- [作品集](${author.works})`,
    `- [預約攝影](${author.booking})`,
    "",
  ].join("\n");
}
