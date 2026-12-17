import { ArrowUpRight, PackageOpen } from "lucide-react";
import { type CSSProperties } from "react";
import { useReveal } from "@/hooks/use-reveal";
import { tools, type Tool } from "@/data/tools";
import { CaseworkSection } from "@/components/site/CaseworkSection";

const pad = (n: number) => String(n).padStart(2, "0");

// 首屏直接列出全部工具：主打工具佔大格，Casework 依編號，其餘排在後面。
const bentoTools = [
  ...tools.filter((tool) => tool.featured),
  ...tools
    .filter((tool) => !tool.featured && tool.series)
    .sort((a, b) => a.series!.step - b.series!.step),
  ...tools.filter((tool) => !tool.featured && !tool.series),
];

function numberOf(tool: Tool) {
  if (tool.featured) return "00";
  return tool.series ? pad(tool.series.step) : undefined;
}

function ToolTile({ tool, index }: { tool: Tool; index: number }) {
  const number = numberOf(tool);
  return (
    <li
      className={tool.featured ? "is-featured" : undefined}
      style={{ transitionDelay: `${index * 35}ms` }}
    >
      <a
        href={tool.href}
        target="_blank"
        rel="noreferrer"
        className="tool-tile"
        style={
          {
            "--tool-ink": tool.identity.color,
            "--tool-paper": tool.identity.background,
          } as CSSProperties
        }
      >
        <span className="tool-tile-meta" aria-hidden="true">
          <span>{number ?? "DONG TOOLS"}</span>
          <ArrowUpRight className="tool-tile-arrow" strokeWidth={1.6} />
        </span>
        <img
          className="tool-tile-logo"
          src={tool.identity.logo}
          alt=""
          width="64"
          height="64"
        />
        <span className="tool-tile-copy">
          <span className="tool-tile-name">{tool.name}</span>
          <span className="tool-tile-label">
            {tool.featured ? tool.identity.purpose : tool.label}
          </span>
        </span>
        <span className="sr-only">{tool.description}（另開新分頁）</span>
      </a>
    </li>
  );
}

export function ToolsGrid() {
  const { ref, visible } = useReveal<HTMLUListElement>();

  if (tools.length === 0)
    return (
      <section
        id="tools"
        aria-labelledby="tools-title"
        className="scroll-mt-20"
      >
        <div className="mx-auto max-w-6xl px-5 pb-20 sm:px-6 sm:pb-28">
          <h2 id="tools-title" className="sr-only">
            現在可以使用的工具
          </h2>
          <div className="rounded-3xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <PackageOpen
              aria-hidden="true"
              className="mx-auto h-6 w-6 text-neutral-400"
            />
            <h3 className="mt-4 text-sm font-medium text-neutral-900">
              工具整理中
            </h3>
            <p className="mt-2 text-sm text-neutral-500">
              完成之後，會從這裡開始出現。
            </p>
          </div>
        </div>
      </section>
    );

  return (
    <>
      <section
        id="tools"
        aria-labelledby="tools-title"
        className="scroll-mt-20"
      >
        <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-6 sm:pb-24">
          <h2 id="tools-title" className="sr-only">
            現在可以使用的工具
          </h2>
          <ul
            ref={ref}
            className={`tools-bento ${visible ? "is-visible" : ""}`}
            aria-label={`全部 ${tools.length} 個工具`}
          >
            {bentoTools.map((tool, index) => (
              <ToolTile key={tool.id} tool={tool} index={index} />
            ))}
          </ul>
        </div>
      </section>

      <CaseworkSection />
    </>
  );
}
