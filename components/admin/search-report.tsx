"use client";

import { useState } from "react";
import { matchPath, readSearchReport, readableURL, summarizePerformance } from "@/lib/search-report";
import { Destination, type Targets } from "./index-review";
import r from "./search-report.module.css";
import s from "./studio.module.css";
import c from "./operations.module.css";

export function SearchReport(props: Targets) {
  const {locale,origin,paths,editors} = props;
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const [report, setReport] = useState<ReturnType<typeof readSearchReport>>();
  const [error, setError] = useState("");
  const [sort, setSort] = useState<"clicks" | "impressions" | "ctr">("impressions");
  const [limit, setLimit] = useState(10);
  const pages = new Set(paths);
  const scoped = report?.dimension==="page" && !!origin;
  const rows = (report?.rows || []).filter(row=>!scoped || matchPath(row.name,origin,pages)).sort((a,b) => b[sort] - a[sort]);
  const stats = summarizePerformance(rows);
  const format = new Intl.NumberFormat(locale);
  return (
    <section className={r.report}>
      <div className={s.sectionHead}>
        <h2>{t("效果报表","Performance report")}</h2>
        <a href="https://search.google.com/search-console/performance/search-analytics" target="_blank" rel="noopener noreferrer">
          Search Console ↗
        </a>
      </div>
      <div className={report ? r.loaded : c.strip}>
        {!report && <div>
          <strong>{t("导入搜索表现 CSV","Read a Search Console export")}</strong>
          <p>{t("从 Search Console「效果」导出并解压，选择查询、网页或日期文件。仅在本页读取，刷新即清空。","Export a performance report, unzip it, and choose a queries, pages or dates CSV. Your data stays in this tab.")}</p>
        </div>}
        {report && <strong>{report.label} · {rows.length}</strong>}
        <label className={s.secondary + " " + c.upload}>
          {report ? t("更换 CSV","Replace CSV") : t("选择 CSV","Choose CSV")}
          <input type="file" accept=".csv,text/csv" onChange={async event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setError("");
            setReport(undefined);
            if (file.size > 5 * 1024 * 1024) {
              setError(t("请使用小于 5 MB 的 CSV。","Choose a CSV smaller than 5 MB."));
              return;
            }
            try {
              setReport(readSearchReport(await file.text()));
              setLimit(10);
            } catch {
              setError(t("未识别报表。请选择包含点击次数和展示次数的中英文 CSV 文件。","Choose a Chinese or English CSV containing clicks and impressions."));
            }
          }}/>
        </label>
        {report && <button type="button" className={c.textButton} onClick={()=>setReport(undefined)}>{t("清除","Clear")}</button>}
      </div>
      {error && <p role="alert">{error}</p>}
      {report && <>
        <div className={r.numbers}>
          <div>{t("总展示","Impressions")}<strong>{format.format(stats.impressions)}</strong></div>
          <div>{t("总点击","Clicks")}<strong>{format.format(stats.clicks)}</strong></div>
          <div>{t("整体点击率","Overall CTR")}<strong>{stats.impressions?(100*stats.ctr).toFixed(2)+"%":"—"}</strong></div>
        </div>
        <p className={s.tip}>{scoped ? t("只计入当前站点地图中的页面。已排除 ","Only sitemap pages. Excluded rows: ")+(report.rows.length-rows.length)+t(" 行。","") :
          t("仅汇总本次导入的行。","Totals cover only the imported rows.")}</p>
        {report.dimension!=="date" && rows.length>0 && <div className={r.review}>
          <h3>{t("优先优化","Where to start")}</h3>
          <p className={s.tip}>{t("至少展示 20 次，且没有点击或点击率低于本报表整体水平。按展示量列出前 5 项。","Top five by impressions, with at least 20 impressions and zero clicks or below-average CTR.")}</p>
          {!stats.opportunities.length && <p>{t("暂无符合条件的项目。","No rows meet these criteria.")}</p>}
          {stats.opportunities.slice(0,5).map((row,i)=>{
            const path = scoped && matchPath(row.name,origin,pages);
            return <div key={i} className={r.finding}>
              <div><strong>{report.dimension==="page" ? readableURL(path || row.name) : row.name}</strong>
                <p>{format.format(row.impressions)} {t("次展示","impressions")} · {format.format(row.clicks)} {t("次点击","clicks")} · {(row.ctr*100).toFixed(2)}% CTR</p>
                <p>{report.dimension==="query" ? t("查看这个词对应的页面，检查标题是否直接回应了搜索需求。","Check which page ranks for this query. Does its title address the search intent?") :
                  row.position && row.position>10 ? t("补齐这个页面独有的内容，从相关分类和专题增加链接。","Add unique details and link from related categories and guides.") :
                  t("检查搜索结果中的标题和摘要，写明用途，避免与相邻页面重复。","Review the title and snippet. State the purpose and distinguish it from similar pages.")}</p>
              </div>
              {path && <Destination path={path} editors={editors} en={locale==="en"}/>}
            </div>;
          })}
        </div>}
        <div className={c.table}>
          <table>
            <thead><tr>
              <th>{report.label}</th>
              {(["impressions","clicks","ctr"] as const).map(key => (
                <th key={key} aria-sort={sort === key ? "descending" : "none"}>
                  <button type="button" className={c.textButton} onClick={() => setSort(key)}>
                    {key === "impressions" ? t("展示","Impressions") : key === "clicks" ? t("点击","Clicks") : t("点击率","CTR")}
                    {sort === key ? " ↓" : ""}
                  </button>
                </th>
              ))}
              <th>{t("平均排名","Position")}</th>
            </tr></thead>
            <tbody>{rows.slice(0,limit).map((row,i) => <tr key={i}>
              <td>{report.dimension==="page" ? readableURL(row.name) : row.name}</td><td>{format.format(row.impressions)}</td><td>{format.format(row.clicks)}</td>
              <td>{(row.ctr*100).toFixed(2)}%</td><td>{row.position?.toFixed(1) ?? "—"}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {limit < rows.length && <button type="button" className={s.secondary} onClick={() => setLimit(limit+25)}>{t("查看更多","Show more")}</button>}
      </>}
    </section>
  );
}
