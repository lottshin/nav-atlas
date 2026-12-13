"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";

import { saveLinkAction, type SaveLinkActionState } from "@/app/admin/actions";
import { AtlasArt } from "@/components/directory/AtlasArt";
import { ArrowUpRightIcon } from "@/components/icons";
import { englishCategory, englishChip, englishDescription, englishTitle } from "@/lib/directory-english";
import { summaryFor } from "@/lib/directory-summary";
import { normalizeCoverUrl, normalizeWebsiteUrl } from "@/lib/link-editor";
import type { AdminLocale } from "@/lib/admin-locale";
import type { CategoryWithLinks, LinkRecord } from "@/lib/types";
import { getDomain } from "@/lib/utils";
import css from "./site-editor.module.css";

type Props = {
  locale: AdminLocale;
  site: LinkRecord | null;
  categories: CategoryWithLinks[];
  categoryId: string;
  featured: boolean;
  onClose: (message?: string) => void;
};

const initialResult: SaveLinkActionState = {
  status: "idle",
  message: "",
  requestId: null,
  editorSessionKey: null
};

export function SiteEditor({ locale, site, categories, categoryId, featured, onClose }: Props) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const dialog = useRef<HTMLDialogElement>(null);
  const error = useRef<HTMLParagraphElement>(null);
  const session = useId();
  const [result, action, pending] = useActionState(saveLinkAction, initialResult);
  const [previewEn, setPreviewEn] = useState(locale === "en");
  const [failedCover, setFailedCover] = useState("");
  const [showValidation, setShowValidation] = useState(false);
  const [discard, setDiscard] = useState(false);

  const initial = {
    title: site?.title ?? "",
    url: site?.url ?? "",
    description: site?.description ?? "",
    categoryId: site?.categoryId ?? categoryId,
    featured: site?.featured ?? featured,
    titleEn: site?.titleEn ?? "",
    descriptionEn: site?.descriptionEn ?? "",
    coverUrl: site?.coverUrl ?? "",
    sortOrder: String(site?.sortOrder ?? 0),
    displayChipPrimary: site?.displayChipPrimary ?? "",
    displayChipSecondary: site?.displayChipSecondary ?? "",
    icon: site?.icon ?? ""
  };
  const [draft, setDraft] = useState(initial);
  const changed = (Object.keys(initial) as Array<keyof typeof draft>).some(key => initial[key] !== draft[key]);
  const url = normalizeWebsiteUrl(draft.url);
  const domain = url ? getDomain(url) : "";
  const coverUrl = normalizeCoverUrl(draft.coverUrl);
  const invalidCover = !!draft.coverUrl.trim() && !coverUrl;
  const invalidUrl = !url && (showValidation || !!draft.url.trim());
  const category = categories.find(option => option.id === draft.categoryId);
  const originalName = draft.title.trim() || domain;
  const name = originalName || t("站点名称", "Site name");
  const description = draft.description.trim();
  const previewTitle = previewEn
    ? draft.titleEn.trim() || englishTitle(name)
    : name === "yandex" && summaryFor(description) !== description ? "Yandex" : name;
  const previewDescription = previewEn ? draft.descriptionEn.trim() || englishDescription(description) : summaryFor(description);
  const previewCategory = category ? (previewEn ? englishCategory(category.name) : category.name) : t("分类", "Category");
  const chip = draft.displayChipPrimary.trim();

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    if (!result.requestId) return;
    if (result.status === "success") onClose(result.message);
    else error.current?.focus();
  }, [result, onClose]);

  function requestClose() {
    if (pending) return;
    if (changed) setDiscard(true);
    else onClose();
  }

  function field(name: Exclude<keyof typeof draft, "featured">) {
    return {
      name,
      value: draft[name],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setDraft({ ...draft, [name]: event.target.value });
        setDiscard(false);
        if (name === "coverUrl") setFailedCover("");
      }
    };
  }

  return (
    <dialog ref={dialog} className={css.sheet} aria-labelledby="site-editor-title"
      onCancel={event => { event.preventDefault(); requestClose(); }}
      onClick={event => { if (event.target === event.currentTarget) requestClose(); }}>
      <form action={action} onSubmit={event => {
        if (!url || invalidCover) {
          event.preventDefault();
          setShowValidation(true);
          const input = event.currentTarget.elements.namedItem(!url ? "url" : "coverUrl") as HTMLInputElement;
          input.closest("details")?.setAttribute("open", "");
          input.focus();
        }
      }}>
        <header className={css.heading}>
          <h2 id="site-editor-title">{site ? t("编辑站点", "Edit link") : t("新增站点", "New link")}</h2>
          <button type="button" aria-label={t("关闭编辑器", "Close editor")} disabled={pending} onClick={requestClose}>
            <svg width="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M5 5 19 19M5 19 19 5" /></svg>
          </button>
        </header>
        <div className={css.body}>
          <fieldset className={css.fields} disabled={pending}>
            {site && <input type="hidden" name="id" value={site.id} />}
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="editorSessionKey" value={session} />
            <label className={css.field}>
              <span>{t("网址", "Website")}</span>
              <input {...field("url")} inputMode="url" maxLength={4096} autoComplete="off" autoCapitalize="off"
                autoFocus required spellCheck={false} placeholder="example.com" aria-invalid={invalidUrl} />
              {invalidUrl && <small className={css.error}>{t("请填写有效网址，例如 example.com", "Enter a valid site, e.g. example.com")}</small>}
            </label>
            <div className={css.pair}>
              <label className={css.field}>
                <span>{t("名称", "Name")}</span>
                <input {...field("title")} maxLength={200} placeholder={domain || t("留空用域名", "Defaults to domain")} />
              </label>
              <label className={css.field}>
                <span>{t("分类", "Category")}</span>
                <select {...field("categoryId")} required>
                  <option disabled value="">{t("选择分类", "Choose a category")}</option>
                  {categories.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
                </select>
              </label>
            </div>
            {!categories.length && <Link href="/admin/categories" className={css.action}>
              {t("还没有分类，先创建一个 →", "Create your first category →")}
            </Link>}
            <label className={css.field}>
              <span>{t("一句话介绍", "Description")}</span>
              <textarea {...field("description")} maxLength={2000} rows={2}
                placeholder={t("它能做什么？比如：写观影记录，翻朋友的片单。", "What is it for? Try: Keep a film diary and share watchlists.")} />
            </label>
            <label className={css.feature}>
              <span>{t("首页精选", "Feature on home")}</span>
              <input type="checkbox" role="switch" name="featured" checked={draft.featured}
                onChange={event => { setDraft({ ...draft, featured: event.target.checked }); setDiscard(false); }} />
            </label>
            <details className={css.options}>
              <summary>{t("英文版", "English copy")}</summary>
              <div>
                <label className={css.field}>
                  <span>{t("英文名称", "English name")}</span>
                  <input {...field("titleEn")} onFocus={() => setPreviewEn(true)} maxLength={200} placeholder={englishTitle(originalName) || "Site name"} />
                </label>
                <label className={css.field}>
                  <span>{t("英文介绍", "English description")}</span>
                  <textarea {...field("descriptionEn")} onFocus={() => setPreviewEn(true)} maxLength={2000} rows={2}
                    placeholder={englishDescription(description) || "What can visitors do here?"} />
                </label>
              </div>
            </details>
            <details className={css.options}>
              <summary>{t("封面图片", "Cover image")}<small>{draft.coverUrl ? t("自定义", "Custom") : t("自动插画", "Automatic")}</small></summary>
              <div>
                <label className={css.field}>
                  <span>{t("图片地址", "Image URL")}</span>
                  <input {...field("coverUrl")} aria-invalid={invalidCover} inputMode="url" placeholder="https://example.com/cover.webp" spellCheck={false} />
                  {invalidCover ? <small className={css.error}>{t("请输入 HTTPS 图片地址或站内图片路径。", "Use an HTTPS image URL or a local image path.")}</small>
                    : coverUrl && coverUrl === failedCover ? <small className={css.error}>{t("未能载入封面，暂时显示自动插画。", "Image failed to load. Showing automatic art instead.")}</small>
                    : <small>{t("留空就会根据站点或分类自动配图。", "Leave blank to use artwork based on the site or category.")}</small>}
                </label>
                {draft.coverUrl && <button className={css.action} type="button" onClick={() => setDraft({ ...draft, coverUrl: "" })}>
                  {t("恢复自动插画", "Use automatic artwork")}
                </button>}
              </div>
            </details>

            <details className={css.options}>
              <summary>{t("更多设置", "More settings")}</summary>
              <div>
                <div className={css.pair}>
                  <label className={css.field}>
                    <span>{t("顺序", "Order")}</span>
                    <input {...field("sortOrder")} type="number" step="1" placeholder="0" />
                    <small>{t("数字越小越靠前", "Lower numbers first")}</small>
                  </label>
                  <label className={css.field}>
                    <span>{t("网站图标", "Site icon")}</span>
                    <input {...field("icon")} placeholder={t("留空自动获取", "Automatic")} />
                  </label>
                </div>
                <div className={css.pair}>
                  <label className={css.field}>
                    <span>{t("海报标签", "Poster label")}</span>
                    <input {...field("displayChipPrimary")} maxLength={14} placeholder={previewCategory} />
                  </label>
                  <label className={css.field}>
                    <span>{t("列表标签", "List label")}</span>
                    <input {...field("displayChipSecondary")} maxLength={14} placeholder={domain} />
                  </label>
                </div>
                <div className={css.chipActions}>
                  <button className={css.action} type="button" onClick={() => setDraft({
                    ...draft,
                    displayChipPrimary: draft.displayChipSecondary,
                    displayChipSecondary: draft.displayChipPrimary
                  })}>{t("交换标签", "Swap labels")}</button>
                  <button className={css.action} type="button" onClick={() => setDraft({ ...draft, displayChipSecondary: "" })}>
                    {t("清空列表标签", "Clear list label")}
                  </button>
                </div>
              </div>
            </details>
          </fieldset>

          <aside className={css.preview} aria-label={t("实时预览", "Live preview")}>
            <div className={css.previewHeader}>
              <span>{t("实时预览", "Live preview")}</span>
              <div>
                <button type="button" aria-pressed={!previewEn} onClick={() => setPreviewEn(false)}>中文</button>
                <button type="button" aria-pressed={previewEn} onClick={() => setPreviewEn(true)}>EN</button>
              </div>
            </div>
            <div className={css.poster} lang={previewEn ? "en" : "zh-CN"}>
              <div className={css.meta}>
                {draft.featured && <b>✳ {previewEn ? "Editor's pick" : "本期精选"}</b>}
                <span>{draft.featured || !chip ? previewCategory : previewEn ? englishChip(chip) : chip}</span>
                <ArrowUpRightIcon width="24" />
              </div>
              <div className={css.art}>
                <AtlasArt title={previewTitle} url={url} category={previewCategory} coverUrl={coverUrl}
                  onCoverError={() => setFailedCover(coverUrl || "")} />
              </div>
              <strong data-long={previewTitle.length > 12}>{previewTitle}</strong>
              <p>{previewDescription || domain}</p>
            </div>
            {url && <a className={css.visit} href={url} target="_blank" rel="noreferrer noopener">
              {domain}<ArrowUpRightIcon width="17" />
            </a>}
          </aside>
        </div>

        <footer className={css.footer}>
          {discard ? (
            <>
              <span className={css.warning} role="alert">{t("要放弃未保存的修改吗？", "Discard your changes?")}</span>
              <button type="button" className={css.cancel} onClick={() => onClose()}>{t("放弃修改", "Discard")}</button>
              <button type="button" className={css.primary} onClick={() => setDiscard(false)}>{t("继续编辑", "Keep editing")}</button>
            </>
          ) : (
            <>
              {result.status === "error" && !pending
                ? <p ref={error} role="alert" tabIndex={-1} className={css.error}>{result.message}</p>
                : <span>{t("保存后立即展示在前台", "Changes go live on save")}</span>}
              <button type="button" className={css.cancel} disabled={pending} onClick={requestClose}>{t("取消", "Cancel")}</button>
              <button className={css.primary} type="submit" disabled={pending || !categories.length}>
                {pending ? t("保存中…", "Saving…") : site ? t("保存修改", "Save changes") : t("创建站点", "Create link")}
              </button>
            </>
          )}
        </footer>
      </form>
    </dialog>
  );
}
