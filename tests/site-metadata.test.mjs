import assert from "node:assert/strict";
import test from "node:test";
import {
  ORGANIZATION_ID,
  buildJsonLd,
  buildLlmsTxt,
  orderedTools,
} from "../scripts/site-metadata.mjs";

const author = {
  name: "Dong Lin Photo",
  home: "https://donglinphoto.com",
  works: "https://donglinphoto.com/works",
  booking: "https://donglinphoto.com/booking",
  services: "活動、舞台與記者會",
  body: "主要拍活動。",
};
const casework = {
  name: "Casework",
  tagline: "一個案子，從報價到報帳。",
  description: "照編號往下做。",
  stages: [
    { id: "pitch", label: "談案" },
    { id: "collect", label: "收款" },
  ],
};
const tool = (id, extra) => ({
  id,
  name: id,
  label: `${id} label`,
  description: `${id} description`,
  href: `https://${id}.example.test`,
  category: "business",
  ...extra,
});
const tools = [
  tool("other", {}),
  tool("scope", {
    series: {
      step: 2,
      stage: "pitch",
      verb: "確認範圍",
      when: "談定時",
      output: "確認書",
      next: [],
    },
  }),
  tool("layout", { featured: true, category: "create" }),
  tool("quote", {
    series: {
      step: 1,
      stage: "pitch",
      verb: "報價",
      when: "客戶問價時",
      output: "報價單",
      next: ["scope"],
    },
  }),
];

test("orders tools as the hub shows them", () => {
  assert.deepEqual(
    orderedTools(tools).map((t) => t.id),
    ["layout", "quote", "scope", "other"],
  );
});

test("structured data names Dong Lin Photo as publisher and creator of every tool", () => {
  const ld = buildJsonLd(tools, author);
  const [site, org, list] = ld["@graph"];
  assert.equal(site.publisher["@id"], ORGANIZATION_ID);
  assert.equal(org["@id"], ORGANIZATION_ID);
  assert.equal(org.url, author.home);
  const apps = list.itemListElement.map((entry) => entry.item);
  assert.deepEqual(
    apps.map((a) => a.url),
    [
      "https://layout.example.test/",
      "https://quote.example.test/",
      "https://scope.example.test/",
      "https://other.example.test/",
    ],
  );
  assert.equal(apps[0].applicationCategory, "MultimediaApplication");
  assert.equal(apps[1].applicationCategory, "BusinessApplication");
  for (const app of apps) assert.equal(app.creator["@id"], ORGANIZATION_ID);
});

test("llms.txt lists the series in order and links back to the author", () => {
  const txt = buildLlmsTxt(tools, casework, author);
  assert.ok(txt.startsWith("# Dong Tools\n\n> "));
  const quote = txt.indexOf(
    "- 01 談案・報價（客戶問價時，產出報價單）：[quote｜quote label](https://quote.example.test/)",
  );
  const scope = txt.indexOf("- 02 談案・確認範圍");
  assert.ok(quote > 0 && scope > quote);
  assert.match(
    txt,
    /## 其他工具\n\n- \[other｜other label\]\(https:\/\/other\.example\.test\/\): other description/,
  );
  assert.match(txt, /- \[Dong Lin Photo\]\(https:\/\/donglinphoto\.com\)/);
});
