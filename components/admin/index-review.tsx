"use client";
import { useState } from "react";
import { indexingAdvice, matchPath, readIndexExamples, readableURL } from "@/lib/search-report";
import type { AdminLocale } from "@/lib/admin-locale";
import s from "./studio.module.css";
import c from "./operations.module.css";
import r from "./search-report.module.css";

export type Targets = {locale:AdminLocale; origin:string; paths:string[]; editors:Record<string,string>};
export function Destination({ path, editors, en }: {path:string; editors:Targets["editors"]; en:boolean}) {
  const edit = editors[path.split("?")[0]];
  return <span className={r.actions}>
    <a href={path} target="_blank" rel="noopener">{en?"Preview":"预览"} ↗</a>
    {edit && <a href={edit} target="_blank" rel="noopener">{en?"Edit":"编辑"} ↗</a>}
  </span>;
}

export function IndexReview({locale,paths,origin,editors}:Targets) {
  const t = (cn:string,en:string) => locale==="zh"?cn:en;
  const [examples,setExamples] = useState<ReturnType<typeof readIndexExamples>>();
  const [error,setError] = useState("");
  const [limit,setLimit] = useState(8);
  const [cause,setCause] = useState<ReturnType<typeof indexingAdvice>>("inspect");
  const advice = {
    blocked:t("检查 robots.txt 和 noindex；确认页面本应公开后再解除限制。","Check robots.txt and noindex. Remove restrictions only for public pages."),
    response:t("打开页面检查响应和跳转，站内链接应指向最终可访问的地址。","Check the response and redirects. Link to the final working URL."),
    canonical:t("核对规范网址，合并重复内容，站内链接统一指向首选版本。","Verify the canonical URL, consolidate duplicates and link to the preferred page."),
    content:t("补充独有的介绍和推荐理由，并从首页或相关专题加入入口。","Add original context and recommendations. Link here from the homepage or a related guide."),
    inspect:t("在 Search Console 的网址检查中确认原因和最近抓取结果。","Use URL Inspection to check the cause and latest crawl.")
  };
  const pages = new Set(paths);
  const matches = new Map<string,NonNullable<typeof examples>[number]>();
  let ignored = 0;
  for (const row of examples || []) {
    const path = matchPath(row.url,origin,pages);
    if (path) matches.set(path,row); else ignored++;
  }
  return <section className={r.report}>
    <div className={s.sectionHead}>
      <h2>{t("未收录页面","Unindexed pages")}</h2>
      <a href="https://search.google.com/search-console/index" target="_blank" rel="noopener noreferrer">Search Console ↗</a>
    </div>
    <div className={examples ? r.loaded : c.strip}>
      {!examples && <div>
        <strong>{t("对照站点地图检查示例网址","Match reported examples to your sitemap")}</strong>
        <p>{origin ? t("从「网页索引」打开一项未收录原因，导入示例网址 CSV。仅比对本域名的公开页面，未出现的网址不作判断。刷新后清空。",
        "Export the example URLs for one non-indexing reason. Only current public URLs on this domain are matched. Missing rows have unknown status.") :
        t("请先配置 NAV_PUBLIC_URL 为网站的公开地址，再比对报表。","Set NAV_PUBLIC_URL to your public origin to match exports.")}</p>
      </div>}
      {examples && <strong>{t("匹配本站页面","Matching pages")} · {matches.size}</strong>}
      {origin && <label className={s.secondary+" "+c.upload}>{examples ? t("更换 CSV","Replace CSV") : t("导入未收录示例","Load examples")}
        <input type="file" accept=".csv,text/csv" onChange={async e=>{
          const file=e.target.files?.[0]; e.target.value="";
          if (!file) return;
          setError(""); setExamples(undefined); setLimit(8); setCause("inspect");
          if (file.size>5*1024*1024) return setError(t("请选择不超过 5 MB 的文件。","Choose a file up to 5 MB."));
          try { setExamples(readIndexExamples(await file.text())); }
          catch { setError(t("请选择含网址和上次抓取时间或原因的示例 CSV，不能使用汇总表。","Choose an example CSV with URL and Last crawled or Reason, not the summary.")); }
        }}/>
      </label>}
      {examples && <button type="button" className={c.textButton} onClick={()=>setExamples(undefined)}>{t("清除","Clear")}</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {examples && <>
      <p className={s.tip}>{t("已忽略站外或不在站点地图中的网址：","Ignored off-site or unlisted URLs: ")}{ignored}</p>
      {Array.from(matches.values()).some(row=>!row.reason) && <label className={r.reason}>
        {t("报表未注明原因，可按导出时的分组选取","Missing reason? Select the group you exported")}
        <select value={cause} onChange={e=>setCause(e.target.value as typeof cause)}>
          <option value="inspect">{t("待确认","Unknown")}</option>
          <option value="content">{t("已发现或已抓取，未编入索引","Discovered or crawled, not indexed")}</option>
          <option value="blocked">{t("抓取或索引受限","Blocked or excluded")}</option>
          <option value="response">{t("重定向或响应错误","Redirect or HTTP error")}</option>
          <option value="canonical">{t("重复页面或规范网址","Duplicate or canonical URL")}</option>
        </select>
      </label>}
      {Array.from(matches).slice(0,limit).map(([path,row])=><div className={r.finding} key={path}>
        <div><strong>{readableURL(path)}</strong>
          <p>{[row.reason,row.crawled].filter(Boolean).join(" · ")}</p>
          <p>{advice[row.reason ? indexingAdvice(row.reason) : cause]}</p></div>
        <Destination path={path} editors={editors} en={locale==="en"}/>
      </div>)}
      {matches.size>limit && <button className={c.textButton} onClick={()=>setLimit(limit+20)}>{t("查看更多","Show more")}</button>}
      {matches.size>0 && <p className={s.tip}>{t("修改后，在 Search Console 检查正式网址，再请求编入索引。导出的示例是历史记录。","After editing, inspect the live URL and request indexing in Search Console. Exports reflect past results.")}</p>}
    </>}
  </section>;
}
