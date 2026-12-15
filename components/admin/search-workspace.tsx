"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SearchReport } from "./search-report";
import { IndexReview, type Targets } from "./index-review";
import s from "./studio.module.css";
import layout from "./reports.module.css";

export function SearchWorkspace({ children, ...targets }: Targets & { children: ReactNode }) {
  const zh = targets.locale === "zh";
  const query = useSearchParams().get("view");
  const current = query === "performance" || query === "indexing" ? query : "site";
  const views = [
    ["site", zh ? "站点检查" : "Site health"],
    ["performance", zh ? "搜索表现" : "Performance"],
    ["indexing", zh ? "收录复查" : "Indexing"]
  ];
  return <>
    <header className={s.head}><h1>{zh ? "搜索与曝光" : "Search & SEO"}</h1></header>
    <nav className={layout.tabs} aria-label={zh ? "搜索诊断" : "Search diagnostics"}>
      {views.map(([id, label]) => {
        const href = id === "site" ? "/admin/seo" : "/admin/seo?view=" + id;
        return <Link key={id} href={href} prefetch={false} aria-current={current === id ? "page" : undefined}
          onNavigate={event => {
            // Keep both local CSV imports mounted while switching views or going back.
            event.preventDefault();
            if (current !== id) window.history.pushState(null, "", href);
          }}>{label}</Link>;
      })}
    </nav>
    <div hidden={current !== "site"}>{children}</div>
    <div hidden={current !== "performance"}><SearchReport {...targets}/></div>
    <div hidden={current !== "indexing"}><IndexReview {...targets}/></div>
  </>;
}
