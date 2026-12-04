import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { buildCaseworkData, renderSeriesScript } from "./casework-series.mjs";
import {
  SITE,
  faqFromHTML,
  hubGraph,
  llmsTxt,
  replaceJsonLd,
  toolGraph,
} from "./structured-data.mjs";

// Render the same public components used by the client. No user data or browser
// storage is read at build time; the hub only renders its tools.ts catalog.
const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: "custom",
});
try {
  const { default: App } = await server.ssrLoadModule("/src/App.tsx");
  const markup = renderToStaticMarkup(createElement(App));
  const file = new URL("../dist/index.html", import.meta.url);
  const html = await readFile(file, "utf8");
  if (!html.includes('<div id="root">'))
    throw new Error("Missing root element");
  const { tools, casework, author } =
    await server.ssrLoadModule("/src/data/tools.ts");
  await writeFile(
    file,
    replaceJsonLd(
      html.replace(
        /<div id="root">[\s\S]*?<\/div>/,
        () => `<div id="root">${markup}</div>`,
      ),
      hubGraph(tools, author),
    ),
  );

  // 本站的工具頁（receipt、travel-expense、thsr-upload）：結構化資料從頁面上的常見問題產生。
  for (const tool of tools.filter((t) => t.href.startsWith(SITE))) {
    const page = new URL(
      `../dist/${tool.href.slice(SITE.length)}index.html`,
      import.meta.url,
    );
    const html = await readFile(page, "utf8");
    await writeFile(
      page,
      replaceJsonLd(html, toolGraph(tool, author, faqFromHTML(html))),
    );
  }
  await writeFile(
    new URL("../dist/llms.txt", import.meta.url),
    llmsTxt(tools, casework, author),
  );

  // Casework series bar shared by every tool in the series (same source: tools.ts).
  const dir = new URL("../dist/casework/", import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL("series.js", dir),
    await renderSeriesScript(buildCaseworkData(tools, casework, author)),
  );
} finally {
  await server.close();
}
