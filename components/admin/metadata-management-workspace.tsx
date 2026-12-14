"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { refreshPageDetailsAction } from "@/app/admin/actions";
import { WebsiteIcon } from "@/components/directory/website-icon";
import { ArrowUpRightIcon, SearchIcon } from "@/components/icons";
import { englishCategory } from "@/lib/directory-english";
import { getAdminIntlLocale, type AdminLocale } from "@/lib/admin-locale";
import type { AdminMetadataQueryState, AdminMetadataRow, MetadataFetchStatus } from "@/lib/types";
import { getDomain } from "@/lib/utils";
import { toSafeHref } from "@/lib/url-safety";
import s from "./studio.module.css";
import c from "./operations.module.css";
import css from "./metadata.module.css";

type Props = {
  advancedEnabled: boolean;
  filters: AdminMetadataQueryState;
  locale: AdminLocale;
  page: number;
  pages: number;
  total: number;
  rows: AdminMetadataRow[];
  summary: Record<MetadataFetchStatus, number>;
};

function failureText(error: string | null, en: boolean) {
  const t = (zh:string, english:string) => en ? english : zh;
  if (/private|reserved|blocked|unsafe/i.test(error || "")) return t("服务器拦截了非公网地址，请检查 DNS。", "Non-public address blocked. Check DNS.");
  if (/DNS|resolve|ENOTFOUND/i.test(error || "")) return t("服务器无法解析域名。", "DNS lookup failed.");
  if (/timeout|timed out|abort/i.test(error || "")) return t("页面响应超时。", "Request timed out.");
  if (/html|content.type/i.test(error || "")) return t("返回内容不是网页。", "No HTML page returned.");
  return t("未能读取网页，可打开原站核对。", "Couldn’t read this page. Check the original site.");
}

export function MetadataManagementWorkspace({ advancedEnabled, filters, locale, page, pages, total, rows, summary }: Props) {
  const router = useRouter();
  const en = locale === "en";
  const t = (zh:string, english:string) => en ? english : zh;
  const [pending, start] = useTransition();
  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState("");
  const failures = rows.filter(row => row.fetchStatus === "error").map(row => row.linkId);
  const labels = { all:t("全部","All"), ok:t("已读取","Ready"), queued:t("排队中","Queued"), error:t("读取失败","Failed"), idle:t("未尝试","Not fetched") };
  const date = new Intl.DateTimeFormat(getAdminIntlLocale(locale), {
    month:"short", day:"numeric", hour:"2-digit", minute:"2-digit"
  });
  function href(change: Partial<AdminMetadataQueryState>, target = 1) {
    const params = new URLSearchParams({ ...filters, ...change });
    if (!params.get("q")) params.delete("q");
    if (target > 1) params.set("page", String(target));
    return "/admin/metadata?" + params;
  }
  function refresh(id?: string) {
    setNotice("");
    setCurrent(id || "batch");
    start(async () => {
      try {
        const result = await refreshPageDetailsAction(id ? [id] : failures, !id);
        const { total: n, failed } = result;
        setNotice(!n ? t("没有需要重试的项目。","Nothing left to retry.") :
          advancedEnabled ? t(`已加入队列：${n} 项。`, `Queued: ${n}.`) :
          t(`已读取 ${n - failed} 项` + (failed ? `，${failed} 项仍未成功。` : "。"),
            `Updated: ${n - failed}.` + (failed ? ` Still unavailable: ${failed}.` : "")));
      } catch { setNotice(t("刷新未完成，请重试。", "Refresh failed. Try again.")); }
    });
  }
  function pager() {
    return <div className={css.pager}>
      <span>{t(`${total} 条记录`, `${total} ${total === 1 ? "record" : "records"}`)}</span>
      {pages > 1 && <>
        {page > 1 ? <Link href={href({}, page-1)}>{t("上一页", "Previous")}</Link> : <span>{t("上一页","Previous")}</span>}
        <b>{page} / {pages}</b>
        {page < pages ? <Link href={href({},page+1)}>{t("下一页", "Next")}</Link> : <span>{t("下一页","Next")}</span>}
      </>}
    </div>;
  }

  return <div>
    <header className={s.head}>
      <div><h1>{t("网页信息", "Page details")}</h1>
        <p>{t("核对网页标题、简介和图标。读取失败不代表网站已下线。", "Check titles, descriptions and icons. A failed fetch doesn’t mean the site is offline.")}</p>
      </div>
      {failures.length > 0 && <button type="button" className={s.primary} disabled={pending} onClick={() => refresh()}>
        {pending && current === "batch" ? t("重试中…","Retrying…") : t("重试本页失败项","Retry failed on page") + " · " + failures.length}
      </button>}
    </header>
    <form className={css.controls} key={JSON.stringify(filters)} onSubmit={e => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      setNotice("");
      router.push(href({q: String(data.get("q") || "").trim(), sort: data.get("sort") as AdminMetadataQueryState["sort"]}));
    }}>
      <label><SearchIcon width={19}/><input type="search" name="q" aria-label={t("搜索网页","Search pages")} defaultValue={filters.q} placeholder={t("搜索站名、网址、网页标题","Name, URL or page title")}/></label>
      <select name="sort" defaultValue={filters.sort} aria-label={t("排序","Sort")} onChange={e => e.target.form?.requestSubmit()}>
        <option value="recent">{t("最近读取","Newest first")}</option>
        <option value="oldest">{t("最早优先","Oldest first")}</option>
        <option value="title">{t("按标题","By title")}</option>
        <option value="status">{t("按状态","By status")}</option>
      </select>
      <button type="submit" className={s.secondary}>{t("查询","Search")}</button>
      {(filters.q || filters.status !== "all" || filters.sort !== "recent") &&
        <Link href="/admin/metadata" onClick={() => setNotice("")}>{t("重置","Reset")}</Link>}
    </form>
    <nav className={c.tabs} aria-label={t("读取状态","Fetch status")}>
      {(["all","error","ok","idle","queued"] as const).map(status =>
        (status !== "queued" || advancedEnabled || summary.queued || filters.status === status) ?
          <Link key={status} href={href({ status })} aria-current={filters.status === status ? "page" : undefined}
            scroll={false} onClick={() => setNotice("")}>
            {labels[status]} <b>{status === "all" ? Object.values(summary).reduce((a,b) => a+b,0) : summary[status]}</b>
          </Link> : null)}
    </nav>
    {notice && <p className={s.notice} role="status">{notice}</p>}
    {pager()}
    {rows.map((row,i) => <article className={css.entry} key={row.linkId}>
      <details>
        <summary>
          <WebsiteIcon linkId={row.linkId} url={row.url} icon="" faviconUrl={row.faviconUrl}
            preferredSource={row.preferredFaviconSource} title={row.title} eager={i<6}/>
          <span className={css.name}><strong>{row.title}</strong><small>{getDomain(row.url)}</small></span>
          <span className={css.state} data-status={row.fetchStatus}>{labels[row.fetchStatus]}</span>
          <time>{row.lastFetchedAt ? date.format(new Date(row.lastFetchedAt)) : "—"}</time>
        </summary>
        <div className={css.details}>
          {row.fetchStatus === "error" && <p>{failureText(row.lastError,en)}</p>}
          <dl>
            <dt>{t("分类","Category")}</dt><dd>{en ? englishCategory(row.categoryName) : row.categoryName}</dd>
            <dt>{t("网页标题","Page title")}</dt><dd>{row.resolvedTitle || "—"}</dd>
            <dt>{t("网页简介","Description")}</dt><dd>{row.resolvedDescription || "—"}</dd>
            <dt>{t("规范网址","Canonical URL")}</dt><dd>{row.canonicalUrl || "—"}</dd>
            {row.lastError && <><dt>{t("错误详情","Last error")}</dt><dd>{row.lastError}</dd></>}
          </dl>
          <div>
            <Link href={"/admin/links?edit=" + encodeURIComponent(row.linkId)}>{t("编辑站点","Edit site")}</Link>
            <a href={toSafeHref(row.url)} target="_blank" rel="noreferrer">{t("访问原站","Visit site")} <ArrowUpRightIcon width={15}/></a>
          </div>
        </div>
      </details>
      <button className={c.textButton} type="button" disabled={pending || row.fetchStatus === "queued"}
        aria-label={t("刷新 ","Refresh ") + row.title} onClick={() => refresh(row.linkId)}>
        {pending && current === row.linkId ? t("刷新中…","Fetching…") : t("刷新","Refresh")}
      </button>
    </article>)}
    {!rows.length && <div className={css.empty}>{t("没有符合条件的网页。","No pages match these filters.")}</div>}
    {pages > 1 && pager()}
  </div>;
}
