"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import {
  removeCategoryFeedbackAction,
  saveCategoryFeedbackAction,
  type CategoryActionState
} from "@/app/admin/actions";
import { SiteIcon } from "@/components/icons";
import type { AdminLocale } from "@/lib/admin-locale";
import { CATEGORY_ICON_OPTIONS, resolveCategoryIcon, type CategoryIconName } from "@/lib/category-icons";
import type { CategoryWithLinks } from "@/lib/types";
import { slugify } from "@/lib/utils";
import studio from "./studio.module.css";
import css from "./categories.module.css";

type Props = { categories: CategoryWithLinks[]; locale: AdminLocale };
type EditorProps = {
  category: CategoryWithLinks | null;
  locale: AdminLocale;
  nextOrder: number;
  onClose: (feedback?: CategoryActionState) => void;
};

const icons: Record<CategoryIconName, string> = {
  search: "搜索", spark: "星光", palette: "调色盘", film: "影片", terminal: "终端",
  check: "勾选", grid: "网格", layers: "图层", ticket: "票券", clapper: "场记板",
  code: "代码", book: "书页", rocket: "火箭", note: "便签", compass: "指南针"
};

const newSite = (id: string) => "/admin/links?new=1&category=" + encodeURIComponent(id);
const initial: CategoryActionState = { status: "idle", message: "" };

function CategoryEditor({ category, locale, nextOrder, onClose }: EditorProps) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const dialog = useRef<HTMLDialogElement>(null);
  const error = useRef<HTMLParagraphElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [confirm, setConfirm] = useState<"remove" | "discard" | null>(null);
  const original = {
    name: category?.name ?? "",
    description: category?.description ?? "",
    slug: category?.slug ?? "",
    icon: resolveCategoryIcon(category?.icon, category?.slug),
    sortOrder: String(category?.sortOrder ?? nextOrder)
  };
  const [draft, setDraft] = useState(original);
  const changed = (Object.keys(draft) as Array<keyof typeof draft>).some(key => draft[key] !== original[key]);
  const slug = slugify(draft.slug.trim()) || category?.slug || slugify(draft.name);
  const hasSites = Boolean(category?.links.length);
  const [result, submit, pending] = useActionState(async (previous: CategoryActionState, data: FormData) => {
    const deleting = data.get("intent") === "remove";
    if (!deleting && !draft.name.trim()) {
      return { status: "error", message: t("请填写分类名称。", "Enter a category name.") } as const;
    }
    try {
      const action = deleting ? removeCategoryFeedbackAction : saveCategoryFeedbackAction;
      const feedback = await action(previous, data);
      return deleting ? { ...feedback, id: undefined } : feedback;
    } catch {
      return { status: "error", message: t("未收到保存结果。请检查网络后再试。", "No response. Check your connection and try again.") } as const;
    }
  }, initial);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    node.querySelector<HTMLInputElement>("input[name=name]")?.focus();
    return () => node.close();
  }, []);

  useEffect(() => {
    if (result.status === "success") onClose(result);
    if (result.status === "error") error.current?.focus();
  }, [result, onClose]);

  useEffect(() => {
    if (confirm) cancel.current?.focus();
  }, [confirm]);

  function requestClose() {
    if (pending) return;
    if (confirm) setConfirm(null);
    else if (changed) setConfirm("discard");
    else onClose();
  }

  return (
    <dialog ref={dialog} className={css.editor} aria-labelledby="category-heading"
      onCancel={event => { event.preventDefault(); requestClose(); }}>
      <form action={submit} aria-busy={pending}>
        <input type="hidden" name="id" value={category?.id ?? ""} />
        <input type="hidden" name="locale" value={locale} />
        <header>
          <h2 id="category-heading">{category ? t("编辑分类", "Edit category") : t("新增分类", "New category")}</h2>
          <button type="button" aria-label={t("关闭", "Close")} onClick={requestClose} disabled={pending}>×</button>
        </header>
        <div className={css.body}>
          <fieldset disabled={pending || !!confirm} hidden={!!confirm}>
            <label className={css.field}>
              <span>{t("分类名称", "Category name")}</span>
              <input name="name" required value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })}
                autoComplete="off" placeholder={t("例如，设计灵感", "e.g. Design inspiration")} />
            </label>
            <label className={css.field}>
              <span>{t("说明", "Description")} <small>{t("选填", "Optional")}</small></span>
              <textarea name="description" rows={2} value={draft.description}
                placeholder={t("这个分类收录了哪些网站？", "What can people find here?")}
                onChange={event => setDraft({ ...draft, description: event.target.value })} />
            </label>
            <details className={css.options}>
              <summary>{t("高级设置", "Advanced settings")} <small>{t("排序、网址、图标", "Order, address, icon")}</small></summary>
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
              <div className={css.field}>
                <span>{t("分类图标", "Category icon")}</span>
                <div className={css.icons} role="radiogroup" aria-label={t("分类图标", "Category icon")}>
                  {CATEGORY_ICON_OPTIONS.map(icon => (
                    <label key={icon} title={t(icons[icon], icon)}>
                      <input type="radio" name="icon" value={icon} aria-label={t(icons[icon], icon)}
                        checked={draft.icon === icon} onChange={() => setDraft({ ...draft, icon })} />
                      <SiteIcon name={icon} width={19} height={19} />
                    </label>
                  ))}
                </div>
              </div>
            </details>
            {category && hasSites && <p className={css.note}>
              {t("如需删除，请先移走该分类中的站点。", "Move the sites out of this category before deleting it.")}{" "}
              <Link href={"/admin/links?category=" + encodeURIComponent(category.id)}>{t("管理站点", "Manage sites")}</Link>
            </p>}
          </fieldset>
          {confirm && <p className={css.question}>
            {confirm === "remove"
              ? t("确定删除空分类「" + category?.name + "」？删除后无法恢复。", "Permanently delete the empty category “" + category?.name + "”?")
              : t("放弃尚未保存的修改？", "Discard your unsaved changes?")}
          </p>}
        </div>
        {result.status === "error" && !pending && <p tabIndex={-1} role="alert" className={css.error} ref={error}>{result.message}</p>}
        <footer>
          {confirm ? <>
            <button type="button" ref={cancel} disabled={pending} onClick={() => setConfirm(null)} className={studio.secondary}>{t("返回编辑", "Keep editing")}</button>
            {confirm === "remove"
              ? <button type="submit" name="intent" value="remove" disabled={pending} className={css.delete}>
                  {pending ? t("删除中…", "Deleting…") : t("确认删除", "Delete category")}
                </button>
              : <button type="button" className={css.delete} onClick={() => onClose()}>{t("放弃修改", "Discard")}</button>}
          </> : <>
            {category && !hasSites && <button key="delete" type="button" className={css.remove} disabled={pending}
              onClick={() => setConfirm("remove")}>{t("删除分类", "Delete")}</button>}
            <button type="button" className={studio.secondary} disabled={pending} onClick={requestClose}>{t("取消", "Cancel")}</button>
            <button type="submit" name="intent" value="save" disabled={pending} className={studio.primary}>
              {pending ? t("保存中…", "Saving…") : t("保存分类", "Save category")}
            </button>
          </>}
        </footer>
      </form>
    </dialog>
  );
}

export function CategoryManagementWorkspace({ categories, locale }: Props) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const router = useRouter();
  const params = useSearchParams();
  const create = params.get("new") === "1";
  const [editor, setEditor] = useState<CategoryWithLinks | "new" | null>(create ? "new" : null);
  const [notice, setNotice] = useState<CategoryActionState | null>(null);
  const nextOrder = categories.reduce((max, category) => Math.max(max, category.sortOrder), 0) + 1;
  const total = categories.reduce((count, category) => count + category.links.length, 0);

  useEffect(() => {
    if (create) setEditor("new");
  }, [create]);

  const close = useCallback((feedback?: CategoryActionState) => {
    setEditor(null);
    if (feedback) setNotice(feedback);
    if (create) {
      const clean = new URLSearchParams(params.toString());
      clean.delete("new");
      router.replace("/admin/categories" + (clean.size ? "?" + clean : ""), { scroll: false });
    } else if (feedback) router.refresh();
  }, [router, create, params]);

  function edit(category: CategoryWithLinks | "new") {
    setNotice(null);
    setEditor(category);
  }

  return (
    <>
      <div className={studio.head}>
        <div>
          <h1>{t("分类", "Categories")}</h1>
          <p>{t(`${categories.length} 个分类，共 ${total} 个站点`, `${categories.length} categories · ${total} sites`)}</p>
        </div>
        <button type="button" className={studio.primary} onClick={() => edit("new")}>＋ {t("新增分类", "New category")}</button>
      </div>

      {notice && <div role="status" className={css.notice}>
        {notice.message}
        {notice.id && <Link href={newSite(notice.id)}>{t("添加站点", "Add site")} →</Link>}
      </div>}

      {categories.length ? (
        <ul className={css.list}>
          {categories.map(category => (
            <li key={category.id} className={css.row}>
              <button type="button" className={css.edit} onClick={() => edit(category)}
                aria-label={t("编辑分类：" + category.name, "Edit category: " + category.name)}>
                <span className={css.icon}><SiteIcon name={resolveCategoryIcon(category.icon, category.slug)} width={21} height={21} /></span>
                <span className={css.label}>
                  <strong>{category.name}</strong>
                  <span>{category.description || "/category/" + category.slug}</span>
                </span>
                <span className={css.count}>
                  {category.links.length} {t("个站点", category.links.length === 1 ? "site" : "sites")}
                </span>
                <span className={css.pencil}>{t("编辑", "Edit")}</span>
              </button>
              <Link href={newSite(category.id)} aria-label={t("添加站点到" + category.name, "Add a site to " + category.name)}>
                ＋ {t("添加站点", "Add site")}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={css.empty}>{t("还没有分类。先创建一个，再添加站点。", "Create your first category to start adding sites.")}</p>
      )}

      {editor && <CategoryEditor key={editor === "new" ? "new" : editor.id}
        locale={locale} category={editor === "new" ? null : editor} nextOrder={nextOrder} onClose={close} />}
    </>
  );
}
