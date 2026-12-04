import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  faqFromHTML,
  hubGraph,
  jsonLdScript,
  llmsTxt,
  replaceJsonLd,
  toolGraph,
} from "../scripts/structured-data.mjs";

const author = {
  name: "Dong Lin Photo",
  home: "https://donglinphoto.com",
  works: "https://donglinphoto.com/works",
  booking: "https://donglinphoto.com/booking",
  services: "活動、舞台與記者會",
  body: "平常在拍照。",
};
const receiptTool = {
  id: "receipt",
  name: "Receipt",
  label: "領據與勞報單製作",
  description: "領據說明",
  href: "https://tools.donglinphoto.com/receipt/",
  series: { step: 4, when: "付款單位沒給格式時" },
};
const page = readFileSync(
  new URL("../public/receipt/index.html", import.meta.url),
  "utf8",
);

test("FAQ is read from the visible guide, tags stripped", () => {
  const faq = faqFromHTML(page);
  assert.ok(faq.length >= 10);
  const who = faq.find((f) => f.q.includes("誰做的"));
  assert.match(who.a, /Dong Lin Photo/);
  assert.match(who.a, /donglinphoto\.com/);
  assert.doesNotMatch(who.a, /<a /);
  assert.ok(faq.some((f) => f.q.includes("勞務報酬單")));
  assert.deepEqual(faqFromHTML("<p>沒有說明</p>"), []);
});

test("tool pages link the app, free offer, FAQ and the Dong Lin Photo entity", () => {
  const g = toolGraph(receiptTool, author, faqFromHTML(page))["@graph"];
  const app = g.find((x) => x["@type"] === "WebApplication");
  assert.equal(app.isAccessibleForFree, true);
  assert.equal(app.offers.price, "0");
  assert.equal(app.author["@id"], "https://donglinphoto.com/#organization");
  const org = g.find((x) => x["@type"] === "Organization");
  assert.equal(org["@id"], "https://donglinphoto.com/#organization");
  assert.ok(g.find((x) => x["@type"] === "FAQPage").mainEntity.length >= 10);
  assert.equal(
    toolGraph(receiptTool, author, [])["@graph"].some(
      (x) => x["@type"] === "FAQPage",
    ),
    false,
  );
});

test("hub lists every tool and llms.txt points back to the author", () => {
  const other = {
    ...receiptTool,
    id: "layout",
    label: "排版",
    series: undefined,
  };
  const g = hubGraph([receiptTool, other], author)["@graph"];
  assert.equal(
    g.find((x) => x["@type"] === "ItemList").itemListElement.length,
    2,
  );
  const txt = llmsTxt(
    [receiptTool, other],
    { name: "Casework", tagline: "t", description: "d" },
    author,
  );
  assert.match(txt, /^# Dong Tools/);
  assert.match(
    txt,
    /\[領據與勞報單製作\]\(https:\/\/tools\.donglinphoto\.com\/receipt\/\)/,
  );
  assert.match(txt, /Casework 04/);
  assert.match(txt, /\[預約與詢價\]\(https:\/\/donglinphoto\.com\/booking\)/);
});

test("JSON-LD is escaped and replaces the existing block", () => {
  assert.doesNotMatch(
    jsonLdScript({ a: "</script>" }),
    /<\/script>.*<\/script>/,
  );
  const html =
    '<head><script type="application/ld+json">{"old":1}</script></head>';
  const out = replaceJsonLd(html, { new: 1 });
  assert.match(out, /"new":1/);
  assert.doesNotMatch(out, /old/);
  assert.match(replaceJsonLd("<head></head>", { x: 1 }), /ld\+json.*<\/head>/s);
});
