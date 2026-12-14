"use client";

import { ControlIcon } from "@/components/admin/control-icon";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  changeSitesAction,
  bulkRefreshFaviconAction,
  bulkRefreshMetadataAction,
  refreshLinkMetadataAction,
  type CategoryActionState
} from "@/app/admin/actions";
import { allSites, categorySites, CategoryEditor, SiteViews, type CategorySummary } from "./category-management-workspace";
import { SiteEditor } from "@/components/admin/site-editor";
import { SelectionBar, type BulkAction } from "./selection-bar";
import { OrderControl } from "./order-control";
import type { SiteEdit } from "@/lib/directory-order";
import { StudioNotice } from "./studio-notice";
import { SubmitButton } from "@/components/admin/submit-button";
import { WebsiteIcon } from "@/components/directory/website-icon";
import { ArrowUpRightIcon, SearchIcon } from "@/components/icons";
import { type AdminLocale, getAdminIntlLocale } from "@/lib/admin-locale";
import type {
  AdminLinkRow, AdminLinksQueryState, LinkMetadataRecord, LinkRecord
} from "@/lib/types";
import { ADMIN_FEATURED_CATEGORY_FILTER } from "@/lib/types";
import { toSafeHref } from "@/lib/url-safety";
import { getDomain } from "@/lib/utils";
import { detailsOnly, reviewStatus } from "@/lib/link-evidence";
import css from "./link-list.module.css";
import studio from "./studio.module.css";

type Props = {
  advancedEnabled: boolean;
  categories: CategorySummary[];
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
  const [categoryEditor, setCategoryEditor] = useState<CategorySummary | null>(null);
  const [notice, showNotice] = useState<{ message: string; undo?: () => Promise<void> }>({ message: "" });
  const setNotice = useCallback((message: string, undo?: () => Promise<void>) => showNotice({ message, undo }), []);
  const [expanded, setExpanded] = useState(false);
  const [searching, startSearch] = useTransition();
  const [applying, setApplying] = useState(false);
  const [failed, setFailed] = useState(false);
  const search = useRef<HTMLInputElement>(null);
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
  const featuredView = featured && !params.has("view");
  const selectedCategory = categories.find(c => c.id === filters.category);
  const scope = !featuredView && params.get("view") !== "all" ? selectedCategory : undefined;
  const resetHref = featuredView ? "/admin/links?featured=true" : scope ? categorySites(scope.id) : allSites;
  const hasAdvanced = !!(filters.tag || filters.collection || filters.metadata !== "all" || filters.status !== "all" ||
    filters.sort !== "sortOrder" || (!featuredView && filters.featured !== "all"));
  const hasFilters = !!(hasAdvanced || filters.q || (filters.category && filters.category !== ADMIN_FEATURED_CATEGORY_FILTER && !scope));
  const categoryId = selectedCategory?.id ?? "";
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      const target = event.target;
      if (event.defaultPrevented || event.isComposing || event.metaKey || event.altKey || event.ctrlKey ||
        document.querySelector("dialog[open]") || !(target instanceof HTMLElement) ||
        target.isContentEditable || target.closest('input:not([type="checkbox"]),textarea,select')) return;
      if (event.key === "/") {
        event.preventDefault();
        search.current?.focus();
        search.current?.select();
      } else if (event.key === "Escape" && !event.repeat && !applying) setSelected([]);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [applying]);

  function filter(form: HTMLFormElement) {
    const next = new URLSearchParams();
    new FormData(form).forEach((value, key) => {
      const text = String(value).trim();
      if (!text || (key === "sort" && text === "sortOrder") ||
        (["status", "metadata", "featured"].includes(key) && text === "all")) return;
      next.set(key, text);
    });
    setSelected([]);
    setNotice("");
    startSearch(() => router.push("/admin/links?" + next, { scroll: false }));
  }

  const messages = {
    move: t("已移动", "Moved"),
    feature: t("已设为精选", "Featured"),
    unfeature: t("已取消精选", "Unfeatured"),
    icons: t("已开始更新图标", "Icon refresh started"),
    metadata: t("已安排更新网页信息", "Metadata refresh queued")
  };

  function finishSelection(message: string, count = visibleSelection.length, undo?: () => Promise<void>) {
    setSelected([]);
    setNotice(message + " · " + count + t(" 个站点", count === 1 ? " site" : " sites"), undo);
  }

  async function applySelection(operation: BulkAction, categoryId?: string) {
    if (applying || !visibleSelection.length) return;
    setApplying(true);
    setNotice("");
    setFailed(false);
    try {
      if (operation === "icons" || operation === "metadata") {
        const data = new FormData();
        data.set("ids", payload);
        await (operation === "icons" ? bulkRefreshFaviconAction : bulkRefreshMetadataAction)(data);
        finishSelection(messages[operation]);
        return;
      }
      const field: SiteEdit["field"] = operation === "move" ? "categoryId" : "featured";
      const target = operation === "move" ? categoryId || "" : operation === "feature";
      const changes = links.filter(site => visibleSelection.includes(site.id) && site[field] !== target)
        .map(site => ({ id: site.id, before: site[field], after: target }));
      if (!changes.length) {
        setSelected([]);
        setNotice(t("所选站点无需修改。", "No changes needed."));
        return;
      }
      await changeSitesAction({ field, changes });
      finishSelection(messages[operation], changes.length, () => changeSitesAction({
        field, changes: changes.map(({ id, before, after }) => ({ id, before: after, after: before }))
      }));
    } catch {
      setFailed(true);
    } finally {
      setApplying(false);
    }
  }

  const [openedDeepLink, setOpenedDeepLink] = useState<string | null>(null);

  useEffect(() => {
    if (deepLink === openedDeepLink) return;
    setOpenedDeepLink(deepLink);
    if (editId) {
      if (editing?.id === editId) setEditor({ site: editing });
      else setNotice(locale === "zh" ? "未找到这个站点，请检查链接。" : "This site could not be found.");
    } else if (isNew) setEditor({ site: null });
    else setEditor(null);
  }, [deepLink, openedDeepLink, editing, editId, isNew, locale, setNotice]);

  const closeEditor = useCallback((message?: string) => {
    setEditor(null);
    if (message) setNotice(message);
    if (deepLink) {
      const next = new URLSearchParams(params.toString());
      next.delete("edit");
      next.delete("new");
      next.delete("url");
      router.replace(next.size ? "/admin/links?" + next : allSites, { scroll: false });
    } else if (message) router.refresh();
  }, [deepLink, params, router, setNotice]);

  const closeCategory = useCallback((feedback?: CategoryActionState) => {
    setCategoryEditor(null);
    if (!feedback) return;
    if (!feedback.id) return router.replace("/admin/links");
    setNotice(feedback.message);
    router.refresh();
  }, [router, setNotice]);

  useEffect(() => {
    setSelected(ids => ids.filter(id => links.some(link => link.id === id)));
  }, [links]);

  useEffect(() => {
    setFailed(false);
  }, [payload]);

  function openEditor(site: LinkRecord | null) {
    setNotice("");
    setEditor({ site });
  }

  function pageHref(target: number) {
    const query = new URLSearchParams(params);
    for (const key of ["edit", "new", "url", "page"]) query.delete(key);
    if (target !== 1) query.set("page", String(target));
    return query.size ? "/admin/links?" + query : allSites;
  }

  function pageButton(direction: "prev" | "next") {
    const prev = direction === "prev";
    const target = page + (prev ? -1 : 1);
    const label = prev ? t("上一页", "Previous page") : t("下一页", "Next page");
    const arrow = <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" stroke="currentColor"
      fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7">
      <path d={prev ? "m12 5-5 5 5 5" : "m8 5 5 5-5 5"} />
    </svg>;
    return target > pages || target < 1 ? <span aria-disabled="true" aria-label={label}>{arrow}</span> :
      <Link href={pageHref(target)} title={label} aria-label={label} prefetch={false} rel={direction}>{arrow}</Link>;
  }

  const pager = pages > 1 && (
    <nav className={css.pager} aria-label={t("站点翻页", "Site pages")}>
      {pageButton("prev")}
      <b aria-live="polite">{page} <em>/ {pages}</em></b>
      {pageButton("next")}
    </nav>
  );

  return (
    <div className={css.workspace}>
      <div className={css.heading}>
        <h1>{scope?.name ?? (featuredView ? t("首页精选", "Featured sites") : t("网站管理", "Sites"))}
          {(scope || hasFilters) && <small>{resultCount}{hasFilters ? " / " + (scope?.count ?? totalLinkCount) : ""}</small>}
        </h1>
        <div className={css.create}>
          {scope && <button type="button" className={studio.secondary}
            onClick={() => setCategoryEditor(scope)}>{t("编辑分类", "Edit category")}</button>}
          {categories.length > 0 ? <button type="button" className={studio.primary} onClick={() => openEditor(null)}>
            <ControlIcon name="add" size={17} />{t("新增站点", "New site")}
          </button> : <Link href="/admin/links?newCategory=1" className={studio.primary}><ControlIcon name="add" size={17} />{t("新增分类", "New category")}</Link>}
        </div>
      </div>
      {!featuredView && <SiteViews categories={categories} locale={locale} view={scope ? "category" : "all"} />}
      {notice.message && <StudioNotice locale={locale} message={notice.message} undo={notice.undo} onDismiss={() => setNotice("")} />}
      <form key={JSON.stringify(filters)} action="/admin/links" method="get" className={css.filters}
        onSubmit={event => { event.preventDefault(); filter(event.currentTarget); }}
        onChange={event => { if (event.target instanceof HTMLSelectElement) filter(event.currentTarget); }}>
        {!featuredView && <input type="hidden" name="view" value={scope ? "category" : "all"} />}
        <div className={css.tools}>
          <label className={css.search}>
            <SearchIcon width={19} />
            <input ref={search} aria-keyshortcuts="/" name="q" type="search" autoComplete="off" defaultValue={filters.q} aria-label={t("搜索站点", "Search links")} placeholder={t("搜站点、域名或用途", "Search by name, domain or use")} />
            <kbd aria-hidden="true">/</kbd>
          </label>
          {scope ? <input type="hidden" name="category" value={scope.id} /> :
          <select name="category" aria-label={t("分类", "Category")} defaultValue={filters.category === ADMIN_FEATURED_CATEGORY_FILTER ? "" : filters.category}>
            <option value="">{t("全部分类", "All categories")}</option>
            {categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}
          </select>}
          <button className={css.more} type="button" aria-label={t("筛选", "Filters")} aria-expanded={expanded} aria-controls="site-filters" onClick={() => setExpanded(!expanded)}>
            <svg width="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M1 5h5m4 0h9M1 15h9m4 0h5" /><circle cx="8" cy="5" r="2" /><circle cx="12" cy="15" r="2" />
            </svg>
            <span>{t("筛选", "Filters")}</span>{hasAdvanced && <i />}
          </button>
          <button className={css.apply} type="submit">{searching ? t("查询中", "Searching") : t("查询", "Search")}</button>
          {hasFilters && <Link href={resetHref} className={css.reset}>{t("重置", "Reset")}</Link>}
        </div>
        <div id="site-filters" className={css.secondary} hidden={!expanded}>
          {featuredView ? <input type="hidden" name="featured" value="true" /> :
          <label>{t("精选", "Featured")}
            <select name="featured" defaultValue={featured ? "true" : filters.featured}>
              <option value="all">{t("全部", "All")}</option>
              <option value="true">{t("只看精选", "Featured only")}</option>
              <option value="false">{t("排除精选", "Not featured")}</option>
            </select>
          </label>}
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
        {!hasFilters && !visibleSelection.length && resultCount > 1 && <OrderControl locale={locale}
          scope={scope ? { kind: "category", id: scope.id } : featuredView ? { kind: "featured" } : { kind: "sites" }}
          title={scope?.name} anchor={links[0]?.id} onNotice={setNotice} />}
        {pager}
      </div>
      <div className={css.records} aria-busy={searching}>
        <div className={css.legend}>
          <input ref={pageSelection} type="checkbox" checked={allSelected} disabled={!links.length || applying} aria-label={t("全选本页", "Select this page")}
            onChange={() => setSelected(allSelected ? [] : links.map(site => site.id))} />
          <span>{t("站点", "Site")}</span>
          <span className={css.category}>{t("分类", "Category")}</span>
          <span className={css.health}>{t("访问状态", "Availability")}</span>
          <span className={css.updated}>{t("更新日期", "Updated")}</span>
          <span className={css.actions}>{t("操作", "Actions")}</span>
        </div>
        {links.map((site, index) => {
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
              <input type="checkbox" checked={visibleSelection.includes(site.id)} disabled={applying} aria-label={t(`选择 ${site.title}`, `Select ${site.title}`)}
                onChange={() => setSelected(ids => ids.includes(site.id) ? ids.filter(id => id !== site.id) : [...ids, site.id])} />
              <button type="button" className={css.site} onClick={() => openEditor(site)} title={site.description}>
                <WebsiteIcon eager={index < 9} linkId={site.id} url={site.url} icon={site.icon} iconUrl={site.iconUrl}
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
          <p>{hasFilters ? t("没有找到符合条件的站点", "No matching sites") : featuredView ? t("还没有精选站点", "No featured sites yet") : scope
            ? t("这个分类还没有站点", "No sites in this category yet") : t("还没有收录网站", "No sites yet")}</p>
          {hasFilters ? <Link href={resetHref}>{t("清除筛选", "Clear filters")}</Link> :
            featuredView && totalLinkCount ? <Link href={allSites}>{t("从已有站点中选择", "Choose from all sites")}</Link> :
            categories.length ? <button type="button" onClick={() => openEditor(null)}>{t("添加第一个站点", "Add your first site")}</button> :
            <Link href="/admin/links?newCategory=1">{t("先创建一个分类", "Create a category first")}</Link>}
        </div>}
      </div>
      {pager}
      {visibleSelection.length > 0 && <SelectionBar locale={locale} categories={categories}
        selected={links.filter(site => visibleSelection.includes(site.id))} advanced={advancedEnabled}
        busy={applying} failed={failed} onRun={applySelection}
        onClear={() => { setSelected([]); pageSelection.current?.focus({ preventScroll: true }); }}
        onRemoved={() => finishSelection(t("已移入回收站", "Moved to trash"))} />}
      {categoryEditor && <CategoryEditor category={categoryEditor} locale={locale}
        nextOrder={categoryEditor.sortOrder} onClose={closeCategory} />}
      {editor && <SiteEditor key={deepLink || editor.site?.id || "new"} site={editor.site} prefillUrl={prefillUrl} locale={locale} categories={categories} categoryId={categoryId}
        featured={featured} onClose={closeEditor} />}
    </div>
  );
}
