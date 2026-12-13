"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  bulkAssignCategoryAction,
  bulkDeleteLinksAction,
  bulkFeatureLinksAction,
  bulkRefreshFaviconAction,
  bulkRefreshMetadataAction,
  bulkUnfeatureLinksAction,
  refreshLinkMetadataAction
} from "@/app/admin/actions";
import { SiteEditor } from "@/components/admin/site-editor";
import { SubmitButton } from "@/components/admin/submit-button";
import { WebsiteIcon } from "@/components/directory/website-icon";
import { ArrowUpRightIcon, SearchIcon } from "@/components/icons";
import { type AdminLocale, getAdminIntlLocale } from "@/lib/admin-locale";
import type {
  AdminLinkRow, AdminLinksQueryState, CategoryRecord, LinkMetadataRecord, LinkRecord
} from "@/lib/types";
import { ADMIN_FEATURED_CATEGORY_FILTER } from "@/lib/types";
import { toSafeHref } from "@/lib/url-safety";
import { getDomain } from "@/lib/utils";
import { detailsOnly, reviewStatus } from "@/lib/link-evidence";
import css from "./link-list.module.css";

type Props = {
  advancedEnabled: boolean;
  categories: Pick<CategoryRecord, "id" | "name">[];
  tags: { id: string; name: string }[];
  collections: { id: string; name: string }[];
  links: Array<Omit<AdminLinkRow, "metadata"> & {
    metadata: Pick<LinkMetadataRecord, "faviconUrl" | "fetchStatus" | "lastFetchedAt"> | null;
  }>;
  editing?: LinkRecord;
  resultCount: number;
  page: number;
  pages: number;
  locale: AdminLocale;
  totalLinkCount: number;
  filters: AdminLinksQueryState;
};

export function LinkManagementWorkspace({
  advancedEnabled, categories, tags, collections, links, locale, totalLinkCount, filters, editing, resultCount, page, pages
}: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const pageSelection = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [editor, setEditor] = useState<{ site: LinkRecord | null } | null>(null);
  const [notice, setNotice] = useState("");
  const [expanded, setExpanded] = useState(false);
  const compactDate = new Intl.DateTimeFormat(getAdminIntlLocale(locale), { month: "short", day: "numeric" });
  const statusNames = {
    healthy: t("正常", "Healthy"), broken: t("页面未找到", "Not found"),
    warning: t("待复查", "Needs review"), unknown: t("未检查", "Unchecked")
  };
  const reviewUrl = "/admin/health?filter=review";
  const metadataNames = {
    idle: t("未抓取", "Not fetched"), queued: t("排队中", "Queued"),
    ok: t("已获取", "Ready"), error: t("抓取失败", "Failed")
  };
  const editId = params.get("edit");
  const isNew = params.get("new") === "1";
  const prefillUrl = isNew && !editId ? params.get("url")?.trim().slice(0, 4096) ?? "" : "";
  const deepLink = editId ? "edit:" + editId : isNew ? "new:" + prefillUrl : null;
  const visibleSelection = selected.filter(id => links.some(link => link.id === id));
  const allSelected = links.length > 0 && visibleSelection.length === links.length;
  const extras = visibleSelection.length > 0 && !allSelected;
  useEffect(() => {
    if (pageSelection.current) pageSelection.current.indeterminate = extras;
  }, [extras]);
  const payload = JSON.stringify(visibleSelection);
  const featured = filters.featured === "true" || filters.category === ADMIN_FEATURED_CATEGORY_FILTER;
  const hasAdvanced = !!(filters.tag || filters.collection || filters.metadata !== "all" || filters.status !== "all" ||
    filters.sort !== "sortOrder" || filters.featured !== "all");
  const hasFilters = !!(hasAdvanced || filters.q || filters.category);
  const categoryId = categories.find(c => c.id === filters.category)?.id ?? categories[0]?.id ?? "";
  const [openedDeepLink, setOpenedDeepLink] = useState<string | null>(null);

  useEffect(() => {
    if (deepLink === openedDeepLink) return;
    setOpenedDeepLink(deepLink);
    if (editId) {
      if (editing?.id === editId) setEditor({ site: editing });
      else setNotice(locale === "zh" ? "未找到这个站点，请检查链接。" : "This site could not be found.");
    } else if (isNew) setEditor({ site: null });
    else setEditor(null);
  }, [deepLink, openedDeepLink, editing, editId, isNew, locale]);

  const closeEditor = useCallback((message?: string) => {
    setEditor(null);
    if (message) setNotice(message);
    if (deepLink) {
      const next = new URLSearchParams(params.toString());
      next.delete("edit");
      next.delete("new");
      next.delete("url");
      router.replace("/admin/links" + (next.size ? "?" + next : ""), { scroll: false });
    } else if (message) router.refresh();
  }, [deepLink, params, router]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    setSelected(ids => ids.filter(id => links.some(link => link.id === id)));
  }, [links]);

  function openEditor(site: LinkRecord | null) {
    setNotice("");
    setEditor({ site });
  }

  function pageHref(target: number) {
    const query = new URLSearchParams(params);
    for (const key of ["edit", "new", "url", "page"]) query.delete(key);
    if (target !== 1) query.set("page", String(target));
    return "/admin/links" + (query.size ? "?" + query : "");
  }

  const pager = pages > 1 && (
    <nav className={css.pager} aria-label={t("站点翻页", "Site pages")}>
      {page > 1
        ? <Link href={pageHref(page - 1)} prefetch={false} rel="prev">{t("← 上一页", "← Prev")}</Link>
        : <span aria-disabled="true">{t("← 上一页", "← Prev")}</span>}
      <b aria-live="polite">{page} / {pages}</b>
      {page < pages
        ? <Link href={pageHref(page + 1)} prefetch={false} rel="next">{t("下一页 →", "Next →")}</Link>
        : <span aria-disabled="true">{t("下一页 →", "Next →")}</span>}
    </nav>
  );

  return (
    <div className={css.workspace}>
      <div className={css.heading}>
        <h1>{featured ? t("首页精选", "Featured sites") : t("网站管理", "Sites")}
          <small>{resultCount}{hasFilters ? " / " + totalLinkCount : ""}</small>
        </h1>
        <button type="button" className={css.new} onClick={() => openEditor(null)}>
          <svg width="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M10 3v14M3 10h14" /></svg>
          {t("新增站点", "New link")}
        </button>
      </div>
      {notice && <div className={css.notice} role="status">{notice}</div>}
      <form key={JSON.stringify(filters)} action="/admin/links" method="get" className={css.filters}>
        <div className={css.tools}>
          <label className={css.search}>
            <SearchIcon width={19} />
            <input name="q" type="search" autoComplete="off" defaultValue={filters.q} aria-label={t("搜索站点", "Search links")} placeholder={t("搜站点、域名或用途", "Search by name, domain or use")} />
          </label>
          <select name="category" aria-label={t("分类", "Category")} defaultValue={filters.category}>
            <option value="">{t("全部分类", "All categories")}</option>
            <option value={ADMIN_FEATURED_CATEGORY_FILTER}>{t("首页精选", "Featured")}</option>
            {categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}
          </select>
          <button className={css.more} type="button" aria-expanded={expanded} aria-controls="site-filters" onClick={() => setExpanded(!expanded)}>
            <svg width="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M1 5h5m4 0h9M1 15h9m4 0h5" /><circle cx="8" cy="5" r="2" /><circle cx="12" cy="15" r="2" />
            </svg>
            {t("筛选", "Filters")}{hasAdvanced && <i />}
          </button>
          <button className={css.apply} type="submit">{t("查询", "Apply")}</button>
          {hasFilters && <Link href="/admin/links" className={css.reset}>{t("重置", "Reset")}</Link>}
        </div>
        <div id="site-filters" className={css.secondary} hidden={!expanded}>
          <label>{t("精选", "Featured")}
            <select name="featured" defaultValue={filters.featured}>
              <option value="all">{t("全部", "All")}</option>
              <option value="true">{t("只看精选", "Featured only")}</option>
              <option value="false">{t("排除精选", "Not featured")}</option>
            </select>
          </label>
          <label>{t("访问状态", "Availability")}
            <select name="status" defaultValue={filters.status}>
              <option value="all">{t("全部", "All")}</option>
              {Object.entries(statusNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
          <label>{t("排序", "Sort")}
            <select name="sort" defaultValue={filters.sort}>
              <option value="sortOrder">{t("手动顺序", "Manual order")}</option>
              <option value="updatedAt">{t("最近更新", "Recently updated")}</option>
              <option value="title">{t("站点名称", "Name")}</option>
              <option value="category">{t("分类", "Category")}</option>
              {advancedEnabled && <option value="metadata">{t("最近抓取", "Recently fetched")}</option>}
            </select>
          </label>
          {advancedEnabled && <>
            <label>{t("标签", "Tag")}
              <select name="tag" defaultValue={filters.tag}>
                <option value="">{t("全部", "All")}</option>
                {tags.map(tag => <option value={tag.id} key={tag.id}>{tag.name}</option>)}
              </select>
            </label>
            <label>{t("集合", "Collection")}
              <select name="collection" defaultValue={filters.collection}>
                <option value="">{t("全部", "All")}</option>
                {collections.map(collection => <option value={collection.id} key={collection.id}>{collection.name}</option>)}
              </select>
            </label>
            <label>{t("网页信息", "Metadata")}
              <select name="metadata" defaultValue={filters.metadata}>
                <option value="all">{t("全部", "All")}</option>
                {Object.entries(metadataNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
            </label>
          </>}
        </div>
      </form>

      <div className={css.rowTools}>
        <Link className={css.reviewLink} href={reviewUrl} prefetch={false}>
          <svg width="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6">
            <path d="M2 10h3l2-5 4 10 2-5h5" />
          </svg>
          {t("复查访问异常", "Review flagged links")}
        </Link>
        {pager}
      </div>
      {visibleSelection.length > 0 && (
        <div className={css.bulk}>
          <strong>{t(`本页已选 ${visibleSelection.length} 项`, `${visibleSelection.length} selected on this page`)}</strong>
          <button className={css.unselect} type="button" onClick={() => setSelected([])}>{t("清空选择", "Clear selection")}</button>
          <form action={bulkAssignCategoryAction}>
            <input type="hidden" name="ids" value={payload} />
            <select name="categoryId" required defaultValue="" aria-label={t("目标分类", "Target category")}>
              <option value="" disabled>{t("选择分类", "Choose category")}</option>
              {categories.map(category => <option value={category.id} key={category.id}>{category.name}</option>)}
            </select>
            <SubmitButton pendingLabel={t("移动中…", "Moving…")}>{t("移动", "Move")}</SubmitButton>
          </form>
          <form action={bulkFeatureLinksAction}>
            <input type="hidden" name="ids" value={payload} />
            <SubmitButton pendingLabel={t("设置中…", "Applying…")}>{t("设为精选", "Feature")}</SubmitButton>
          </form>
          <form action={bulkUnfeatureLinksAction}>
            <input type="hidden" name="ids" value={payload} />
            <SubmitButton pendingLabel={t("设置中…", "Applying…")}>{t("取消精选", "Unfeature")}</SubmitButton>
          </form>
          <form action={bulkRefreshFaviconAction}>
            <input type="hidden" name="ids" value={payload} />
            <SubmitButton pendingLabel={t("更新中…", "Updating…")}>{t("更新图标", "Refresh icons")}</SubmitButton>
          </form>
          {advancedEnabled && <form action={bulkRefreshMetadataAction}>
            <input type="hidden" name="ids" value={payload} />
            <SubmitButton pendingLabel={t("更新中…", "Updating…")}>{t("更新网页信息", "Refresh metadata")}</SubmitButton>
          </form>}
          <form action={bulkDeleteLinksAction} onSubmit={event => {
            if (!window.confirm(t(`删除已选的 ${visibleSelection.length} 个站点？此操作无法撤销。`, `Delete ${visibleSelection.length} selected sites? This cannot be undone.`))) event.preventDefault();
          }}>
            <input type="hidden" name="ids" value={payload} />
            <SubmitButton className={css.delete} pendingLabel={t("删除中…", "Deleting…")}>{t("删除", "Delete")}</SubmitButton>
          </form>
        </div>
      )}

      <div className={css.records}>
        <div className={css.legend}>
          <input ref={pageSelection} type="checkbox" checked={allSelected} disabled={!links.length} aria-label={t("全选本页", "Select this page")}
            onChange={() => setSelected(allSelected ? [] : links.map(site => site.id))} />
          <span>{t("站点", "Site")}</span>
          <span className={css.category}>{t("分类", "Category")}</span>
          <span className={css.health}>{t("访问状态", "Availability")}</span>
          <span className={css.updated}>{t("更新日期", "Updated")}</span>
          <span className={css.actions}>{t("操作", "Actions")}</span>
        </div>
        {links.map(site => {
          const status = reviewStatus(site);
          const needsReview = status === "warning" || status === "broken";
          const partial = detailsOnly(site);
          const healthText = partial ? t("信息不全", "Incomplete")
            : needsReview && !site.httpStatus ? t("未连通", "No response") : statusNames[status];
          const labels = [site.displayChipPrimary, site.displayChipSecondary].filter(Boolean);
          const tags = [...site.tags, ...site.collections].map(tag => tag.name);
          const detail = [...new Set([...labels, ...tags])].join(" · ");
          return (
            <div key={site.id} className={css.row}>
              <input type="checkbox" checked={visibleSelection.includes(site.id)} aria-label={t(`选择 ${site.title}`, `Select ${site.title}`)}
                onChange={() => setSelected(ids => ids.includes(site.id) ? ids.filter(id => id !== site.id) : [...ids, site.id])} />
              <button type="button" className={css.site} onClick={() => openEditor(site)} title={site.description}>
                <WebsiteIcon linkId={site.id} url={site.url} icon={site.icon} iconUrl={site.iconUrl}
                  faviconUrl={site.metadata?.faviconUrl ?? site.faviconUrl} preferredSource={site.preferredFaviconSource} title={site.title} />
                <span>
                  <strong>{site.title}{site.featured && <i aria-label={t("首页精选", "Featured")} title={t("首页精选", "Featured")}>✳</i>}</strong>
                  <small>{getDomain(site.url)}<span className={css.condensed}> · {site.categoryName}</span></small>
                </span>
              </button>
              <div className={css.category}>{site.categoryName}{detail && <small title={detail}>{detail}</small>}</div>
              {needsReview ? (
                <Link href={partial ? "/admin/health?filter=details" : reviewUrl} prefetch={false} className={css.health}
                  data-status={partial ? "details" : status}
                  aria-label={site.title + " · " + healthText}
                  title={site.httpStatus ? "HTTP " + site.httpStatus : t("上次检查未收到响应，请复查", "No response on the last check. Review this link.")}>
                  <i />{healthText}
                </Link>
              ) : (
                <span className={css.health} data-status={status}><i />{healthText}</span>
              )}
              <div className={css.updated}>{compactDate.format(new Date(site.updatedAt))}
                {advancedEnabled && <small title={site.metadata?.lastFetchedAt ? compactDate.format(new Date(site.metadata.lastFetchedAt)) : undefined}>
                  {metadataNames[site.metadata?.fetchStatus ?? "idle"]}
                </small>}
              </div>
              <div className={css.actions}>
                {advancedEnabled && <form action={refreshLinkMetadataAction}>
                  <input type="hidden" name="id" value={site.id} />
                  <SubmitButton pendingLabel="…">{t("更新信息", "Refresh")}</SubmitButton>
                </form>}
                <button type="button" aria-label={t(`编辑 ${site.title}`, `Edit ${site.title}`)} onClick={() => openEditor(site)}>{t("编辑", "Edit")}</button>
                <a href={toSafeHref(site.url)} target="_blank" rel="noopener noreferrer"
                  aria-label={t(`打开 ${site.title}`, `Open ${site.title}`)}><ArrowUpRightIcon width={19} /></a>
              </div>
            </div>
          );
        })}
        {!links.length && <div className={css.empty}>
          <p>{hasFilters ? t("没有找到符合条件的站点", "No matching sites") : t("还没有收录网站", "No sites yet")}</p>
          {hasFilters ? <Link href="/admin/links">{t("查看全部站点", "View all sites")}</Link> :
            categories.length ? <button type="button" onClick={() => openEditor(null)}>{t("添加第一个站点", "Add your first site")}</button> :
            <Link href="/admin/categories">{t("先创建一个分类", "Create a category first")}</Link>}
        </div>}
      </div>
      {pager}
      {editor && <SiteEditor key={deepLink || editor.site?.id || "new"} site={editor.site} prefillUrl={prefillUrl} locale={locale} categories={categories} categoryId={categoryId}
        featured={featured} onClose={closeEditor} />}
    </div>
  );
}
