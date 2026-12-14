"use client";

import { ControlIcon } from "@/components/admin/control-icon";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import {
  removeCategoryFeedbackAction,
  saveCategoryFeedbackAction,
  type CategoryActionState
} from "@/app/admin/actions";
import { SearchIcon, SiteIcon } from "@/components/icons";
import { SiteEditor } from "@/components/admin/site-editor";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { useEditorialSuggestion } from "./editorial-suggestion";
import editorial from "./editorial-suggestion.module.css";
import { OrderControl } from "./order-control";
import { StudioNotice } from "./studio-notice";
import type { AdminLocale } from "@/lib/admin-locale";
import { CategoryIconPicker } from "./category-icon-picker";
import { iconLabels, recommendIcon } from "./category-icon-catalog";
import { CATEGORY_ICON_OPTIONS, resolveCategoryIcon } from "@/lib/category-icons";
import type { CategoryRecord } from "@/lib/types";
import { slugify } from "@/lib/utils";
import studio from "./studio.module.css";
import css from "./categories.module.css";

export type CategorySummary = CategoryRecord & { count: number };
type Props = { categories: CategorySummary[]; locale: AdminLocale };
type EditorProps = {
  category: CategorySummary | null;
  locale: AdminLocale;
  nextOrder: number;
  onClose: (feedback?: CategoryActionState) => void;
};


export const allSites = "/admin/links?view=all";
export const categorySites = (id: string) => "/admin/links?category=" + encodeURIComponent(id);
const initial: CategoryActionState = { status: "idle", message: "" };

export function SiteViews({ categories, locale, view }: Props & { view: "categories" | "all" | "category" }) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const total = categories.reduce((n, category) => n + category.count, 0);
  return (
    <nav className={css.views} aria-label={t("网站管理视图", "Site views")}>
      <Link href="/admin/links" aria-current={view !== "all" ? "page" : undefined}
        aria-label={view === "category" ? t("返回分类", "Back to categories") : undefined}>
        {view === "category" && <span aria-hidden="true">←</span>}
        {t("分类", "Categories")} <small>{categories.length}</small>
      </Link>
      <Link href={allSites} aria-current={view === "all" ? "page" : undefined}>
        {t("全部", "All")} <small>{total}</small>
      </Link>
    </nav>
  );
}

export function CategoryEditor({ category, locale, nextOrder, onClose }: EditorProps) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const dialog = useRef<HTMLDialogElement>(null);
  const error = useRef<HTMLParagraphElement>(null);
  const currentCategory = useSearchParams().get("category");
  const [confirm, setConfirm] = useState<"remove" | "discard" | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const original = {
    name: category?.name ?? "",
    description: category?.description ?? "",
    slug: category?.slug ?? "",
    icon: resolveCategoryIcon(category?.icon, category?.slug),
    sortOrder: String(category?.sortOrder ?? nextOrder)
  };
  const [draft, setDraft] = useState(original);
  const [choosing, setChoosing] = useState(false);
  const [automatic, setAutomatic] = useState(!category);
  const recommended = recommendIcon(draft.name);
  const icon = automatic ? recommended : draft.icon;
  const iconName = iconLabels[icon][locale === "en" ? 1 : 0];
  const suggestion = useEditorialSuggestion({
    kind: "category", categoryId: category?.id, name: draft.name, existing: draft.description, locale
  }, description => setDraft(prev => ({ ...prev, description })));
  const changed = icon !== original.icon || (Object.keys(draft) as Array<keyof typeof draft>).some(key => key !== "icon" && draft[key] !== original[key]);
  const slug = slugify(draft.slug.trim()) || category?.slug || slugify(draft.name);
  const hasSites = Boolean(category?.count);
  const unavailable = t("未收到操作结果。请检查网络后再试。", "No response. Check your connection and try again.");
  const [result, submit, pending] = useActionState<CategoryActionState, FormData>(async (previous, data) => {
    if (!draft.name.trim()) return { status: "error", message: t("请填写分类名称。", "Enter a category name.") };
    try {
      return await saveCategoryFeedbackAction(previous, data);
    } catch {
      return { status: "error", message: unavailable };
    }
  }, initial);

  // Delete by stored ID only. Invalid or unsaved form values must never turn
  // this confirmation into a save or trigger validation in the editor below.
  async function remove() {
    if (removing || pending || !category || hasSites || confirm !== "remove") return;
    setRemoving(true);
    setRemoveError("");
    const data = new FormData();
    data.set("id", category.id);
    data.set("locale", locale);
    try {
      const feedback = await removeCategoryFeedbackAction(initial, data);
      if (feedback.status === "success") onClose({ ...feedback, id: undefined });
      else setRemoveError(feedback.message);
    } catch {
      setRemoveError(unavailable);
    } finally {
      setRemoving(false);
    }
  }

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    if (window.matchMedia("(pointer: fine)").matches) node.querySelector<HTMLInputElement>("input[name=name]")?.focus();
    else node.querySelector("h2")?.focus({ preventScroll: true });
    return () => node.close();
  }, []);

  useEffect(() => {
    if (result.status === "success") onClose(result);
    if (result.status === "error") error.current?.focus();
  }, [result, onClose]);

  function requestClose() {
    if (pending || removing || confirm) return;
    if (changed) setConfirm("discard");
    else onClose();
  }

  return <>
    <dialog ref={dialog} className={css.editor} aria-labelledby="category-heading"
      onCancel={event => { event.preventDefault(); requestClose(); }}
      onKeyDown={event => {
        if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) requestClose();
      }}
      onClick={event => { if (event.target === event.currentTarget) requestClose(); }}>
      <form action={submit} aria-busy={pending}>
        <input type="hidden" name="id" value={category?.id ?? ""} />
        <input type="hidden" name="locale" value={locale} />
        <header>
          <h2 id="category-heading" tabIndex={-1}>{category ? t("编辑分类", "Edit category") : t("新增分类", "New category")}</h2>
          <button type="button" aria-label={t("关闭", "Close")} onClick={requestClose} disabled={pending}><ControlIcon name="close" size={19} /></button>
        </header>
        <div className={css.body}>
          <fieldset disabled={pending}>
            <input type="hidden" name="icon" value={icon} />
            <div className={css.field}>
              <label htmlFor="category-name">{t("分类名称", "Category name")}</label>
              <div className={css.name}>
                <button type="button" aria-label={t("更换图标：", "Change icon: ") + iconName}
                  aria-haspopup="dialog" onClick={() => setChoosing(true)}>
                  <SiteIcon name={icon} width={20} height={20} /><ControlIcon name="expand" size={13} />
                </button>
                <input name="name" id="category-name" required value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })}
                  autoComplete="off" placeholder={t("例如，设计灵感", "e.g. Design inspiration")} />
              </div>
            </div>
            <div className={css.field}>
              <div className={editorial.heading}>
                <label htmlFor="category-description">{t("说明", "Description")}</label>
                <small>{t("选填", "Optional")}</small>
                {suggestion.button}
              </div>
              <textarea id="category-description" name="description" rows={2} value={draft.description}
                placeholder={t("这个分类收录了哪些网站？", "What can people find here?")}
                onChange={event => setDraft({ ...draft, description: event.target.value })} />
            </div>
            <details className={css.options}>
              <summary>{t("高级设置", "Advanced settings")} <small>{t("排序、网址、图标", "Order, address, icon")}</small>
                <svg width="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m3 6 5 5 5-5" /></svg>
              </summary>
              <label className={css.field}>
                <span>{t("显示顺序", "Display order")} <small>{t("数字越小，位置越靠前", "Lower numbers appear first")}</small></span>
                <input name="sortOrder" value={draft.sortOrder} type="number" step={1} onChange={event => setDraft({ ...draft, sortOrder: event.target.value })} />
              </label>
              <label className={css.field}>
                <span>{t("自定义网址", "Custom address")}</span>
                <input name="slug" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={draft.slug}
                  placeholder={category?.slug || t("根据名称自动生成", "Generated from the name")}
                  onChange={event => setDraft({ ...draft, slug: event.target.value })} />
                <small>/category/{slug || "…"}</small>
                {category && slug !== category.slug && <small className={css.danger}>
                  {t("修改后，原来的分类链接将失效。", "Changing the address will break existing links to this category.")}
                </small>}
              </label>
              <button type="button" className={css.iconRow} aria-haspopup="dialog" onClick={() => setChoosing(true)}>
                <SiteIcon name={icon} width={20} height={20} />
                {t("分类图标", "Category icon")}
                <small>{iconName} · {t("全部 ", "Browse ")}{CATEGORY_ICON_OPTIONS.length}</small>
                <ControlIcon name="next" size={15} />
              </button>
            </details>
            {category && hasSites && <p className={css.note}>
              {t("如需删除，请先移走该分类中的站点。", "Move the sites out of this category before deleting it.")}{" "}
              {!changed && currentCategory !== category.id && <Link href={categorySites(category.id)}>{t("管理站点", "Manage sites")}</Link>}
            </p>}
          </fieldset>
        </div>
        {result.status === "error" && !pending &&
          <p tabIndex={-1} role="alert" className={css.error} ref={error}>{result.message}</p>}
        <footer>
          {category && !hasSites && <button type="button" className={css.remove} disabled={pending} aria-haspopup="dialog"
            onClick={() => { setRemoveError(""); setConfirm("remove"); }}>{t("删除分类", "Delete")}</button>}
          <button type="button" className={studio.secondary} disabled={pending} onClick={requestClose}>{t("取消", "Cancel")}</button>
          <button type="submit" disabled={pending || !changed || !draft.name.trim()} className={studio.primary}>
            {pending ? t("保存中…", "Saving…") : t("保存分类", "Save category")}
          </button>
        </footer>
      </form>
    </dialog>
    {choosing && <CategoryIconPicker en={locale === "en"} selected={icon} suggested={recommended}
      close={() => setChoosing(false)} onSelect={next => {
        setAutomatic(!next);
        setDraft(prev => ({ ...prev, icon: next ?? recommended }));
        setChoosing(false);
      }} />}
    {suggestion.dialog}
    {confirm === "discard" && <ConfirmDialog destructive
      title={t("放弃未保存的修改？", "Discard unsaved changes?")}
      description={category ? t("分类将保留上次保存的内容。", "The category will keep its last saved version.")
        : t("关闭后，刚填写的分类信息将丢失。", "Closing will discard the details of this new category.")}
      confirmLabel={t("放弃修改", "Discard")} cancelLabel={t("继续编辑", "Keep editing")}
      onConfirm={() => onClose()} onCancel={() => setConfirm(null)} />}
    {confirm === "remove" && category && <ConfirmDialog destructive busy={removing}
      title={t("删除这个分类？", "Delete this category?")}
      description={t("空分类「" + category.name + "」将移入回收站，30 天内可以恢复。", "Restore the empty category “" + category.name + "” from Trash within 30 days.")}
      confirmLabel={removing ? t("移入中…", "Moving…") : t("移入回收站", "Move to trash")} cancelLabel={t("取消", "Cancel")}
      onConfirm={() => void remove()} onCancel={() => setConfirm(null)} confirmDisabled={hasSites}>
      {removeError && <p role="alert" className={css.removeError}>{removeError}</p>}
    </ConfirmDialog>}
  </>;
}

export function CategoryManagementWorkspace({ categories, locale }: Props) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const router = useRouter();
  const params = useSearchParams();
  const create = params.get("newCategory") === "1";
  const editId = params.get("editCategory");
  const [editor, setEditor] = useState<CategorySummary | "new" | null>(null);
  const [addTo, setAddTo] = useState<string | null>(null);
  const [notice, setNotice] = useState<(CategoryActionState & { undo?: () => Promise<void> }) | null>(null);
  const [query, setQuery] = useState("");
  const keyword = query.trim().toLowerCase();
  const searchable = categories.length > 8;
  const matches = !searchable || !keyword ? categories : categories.filter(category =>
    [category.name, category.description, category.slug].some(value => value.toLowerCase().includes(keyword)));
  const savedId = notice?.id;
  const nextOrder = categories.reduce((max, category) => Math.max(max, category.sortOrder), 0) + 1;

  useEffect(() => {
    if (create) setEditor("new");
    else if (editId) setEditor(categories.find(c => c.id === editId) ?? null);
  }, [create, editId, categories]);

  const close = useCallback((feedback?: CategoryActionState) => {
    setEditor(null);
    if (feedback) { setQuery(""); setNotice(feedback); }
    if (create || editId) router.replace("/admin/links", { scroll: false });
    else if (feedback) router.refresh();
  }, [router, create, editId]);

  const closeSite = useCallback((message?: string) => {
    setAddTo(null);
    if (message) {
      setNotice({ status: "success", message });
      router.refresh();
    }
  }, [router]);

  function addSite(id: string) {
    setNotice(null);
    setAddTo(id);
  }

  function edit(category: CategorySummary | "new") {
    setNotice(null);
    setEditor(category);
  }

  return (
    <>
      <div className={studio.head}>
        <h1>{t("网站管理", "Sites")}</h1>
        <div className={css.create}>
          <button type="button" className={categories.length ? studio.secondary : studio.primary}
            onClick={() => edit("new")}><ControlIcon name="add" size={17} />{t("新增分类", "New category")}</button>
          {categories.length > 0 && <button type="button" className={studio.primary}
            onClick={() => addSite("")}><ControlIcon name="add" size={17} />{t("新增站点", "New site")}</button>}
        </div>
      </div>

      <div className={css.controls}>
        <SiteViews categories={categories} locale={locale} view="categories" />
        {!keyword && categories.length > 1 && <OrderControl scope={{ kind: "categories" }} locale={locale}
          onNotice={(message, undo) => setNotice(message ? { status: "success", message, undo } : null)} />}
        {searchable && <label className={css.search}>
          <SearchIcon width={18} />
          <input type="search" placeholder={t("搜索分类", "Find a category")} aria-label={t("搜索分类", "Find a category")}
            value={query} onChange={event => setQuery(event.target.value)} />
          <span role="status">{keyword && matches.length + " / " + categories.length}</span>
        </label>}
      </div>
      {notice && <StudioNotice locale={locale} message={notice.message} undo={notice.undo} onDismiss={() => setNotice(null)}>
        {savedId && <button type="button" onClick={() => addSite(savedId)}>{t("添加站点", "Add site")} →</button>}
      </StudioNotice>}

      {matches.length ? (
        <ul className={css.list}>
          {matches.map(category => (
            <li key={category.id} className={css.row} data-saved={category.id === savedId}>
              <Link href={categorySites(category.id)} prefetch={false} className={css.browse}
                aria-label={t("管理站点：" + category.name, "Manage sites: " + category.name)}>
                <span className={css.icon}><SiteIcon name={resolveCategoryIcon(category.icon, category.slug)} width={21} height={21} /></span>
                <span className={css.label}>
                  <strong>{category.name}</strong>
                  {category.description && <span>{category.description}</span>}
                </span>
                <span className={css.count}>
                  {category.count === 0 ? t("暂无站点", "No sites") : category.count + t(" 个站点", category.count === 1 ? " site" : " sites")}
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="m6 3 5 5-5 5"/>
                  </svg>
                </span>
              </Link>
              <button type="button" className={css.pencil} onClick={() => edit(category)}
                aria-label={t("编辑分类：" + category.name, "Edit category: " + category.name)}>{t("编辑", "Edit")}</button>
              <button type="button" className={css.add} onClick={() => addSite(category.id)}
                aria-label={t("添加站点到" + category.name, "Add a site to " + category.name)}>
                <ControlIcon name="add" size={17} />{t("添加站点", "Add site")}
              </button>
            </li>
          ))}
        </ul>
      ) : categories.length ? (
        <p className={css.empty}>{t("未找到匹配的分类", "No categories found")} <button type="button" onClick={() => setQuery("")}>{t("清除搜索", "Clear search")}</button></p>
      ) : (
        <p className={css.empty}>{t("还没有分类。先创建一个，再添加站点。", "Create your first category to start adding sites.")}</p>
      )}

      {editor && <CategoryEditor key={editor === "new" ? "new" : editor.id}
        locale={locale} category={editor === "new" ? null : editor} nextOrder={nextOrder} onClose={close} />}
      {addTo !== null && <SiteEditor locale={locale} site={null} categories={categories}
        categoryId={addTo || ""} categoryPreset={!!addTo} featured={false} onClose={closeSite} />}
    </>
  );
}
