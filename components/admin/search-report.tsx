"use client";

import { useState } from "react";
import { readSearchReport } from "@/lib/search-report";
import type { AdminLocale } from "@/lib/admin-locale";
import s from "./studio.module.css";
import c from "./operations.module.css";

export function SearchReport({ locale }: { locale: AdminLocale }) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const [report, setReport] = useState<ReturnType<typeof readSearchReport>>();
  const [error, setError] = useState("");
  const [sort, setSort] = useState<"clicks" | "impressions" | "ctr">("impressions");
  const [limit, setLimit] = useState(10);
  const rows = report ? [...report.rows].sort((a,b) => b[sort] - a[sort]) : [];
  const format = new Intl.NumberFormat(locale);
  return (
    <section className={s.group}>
      <div className={s.sectionHead}>
        <h2>{t("真实搜索表现","Search performance")}</h2>
        <a href="https://search.google.com/search-console/performance/search-analytics" target="_blank" rel="noopener noreferrer">
          Search Console ↗
        </a>
      </div>
      <div className={c.strip}>
        <div>
          <strong>{t("导入 Google Search Console 报表","Read a Search Console export")}</strong>
          <p>{t("在「效果」中导出 CSV，解压后选择查询、网页或日期文件。只在本页读取，刷新后清空。","Export a performance report, unzip it, and choose a queries, pages or dates CSV. Your data stays in this tab.")}</p>
        </div>
        <label className={s.secondary + " " + c.upload}>
          {t("选择 CSV","Choose CSV")}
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
      </div>
      {error && <p role="alert">{error}</p>}
      {report && <>
        <div className={c.table}>
          <table>
            <thead><tr>
              <th>{report.label} · {rows.length}</th>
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
              <td>{row.name}</td><td>{format.format(row.impressions)}</td><td>{format.format(row.clicks)}</td>
              <td>{(row.ctr*100).toFixed(2)}%</td><td>{row.position?.toFixed(1) ?? "—"}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {limit < rows.length && <button type="button" className={s.secondary} onClick={() => setLimit(limit+25)}>{t("查看更多","Show more")}</button>}
      </>}
    </section>
  );
}
