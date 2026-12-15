"use client";

import { createContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { saveSettingsAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { useUnsavedNavigation } from "@/components/admin/use-unsaved-navigation";
import { useEditorialSuggestion } from "./editorial-suggestion";
import editorial from "./editorial-suggestion.module.css";
import { directoryDescription, displayBrand, publicTitle } from "@/lib/site-brand";
import type { AdminLocale } from "@/lib/admin-locale";
import type { SiteSettingsRecord } from "@/lib/types";
import s from "./studio.module.css";
import css from "./settings-workspace.module.css";

// Both tabs stay mounted. Share only a dirty flag, never provider form data.
export const ModelDirtyContext = createContext<((dirty: boolean) => void) | null>(null);

export function SettingsWorkspace({ settings, locale, origin, children }: {
  settings: SiteSettingsRecord; locale: AdminLocale; origin: string; children: ReactNode;
}) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const brand = displayBrand(settings);
  const defaults = {
    brandZh: brand.zh, brandEn: brand.en, siteName: settings.siteName, heroTitle: brand.title,
    heroSubtitle: settings.heroSubtitle, featuredSectionTitle: brand.featured,
    defaultTheme: settings.defaultTheme, adminBranding: settings.adminBranding,
    secondaryEntrySource: settings.secondaryEntrySource, secondaryEntryFallback: settings.secondaryEntryFallback
  };
  const [saved, setSaved] = useState(defaults);
  const [draft, setDraft] = useState(defaults);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [invalid, setInvalid] = useState("");
  const [modelTab, setModelTab] = useState(false);
  const [modelDirty, setModelDirty] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [previewEn, setPreviewEn] = useState(locale === "en");
  const page = useRef<HTMLDivElement>(null);
  const general = useRef<HTMLFormElement>(null);
  const changed = (Object.keys(saved) as (keyof typeof saved)[]).filter(key => saved[key] !== draft[key]);
  const dirty = changed.length > 0;
  const { leave, stay } = useUnsavedNavigation(dirty || modelDirty);
  const unsaved = t("未保存", "Unsaved");
  const required = t("此项不能为空。", "This field is required.");
  const slash = t("名称不能包含 / 。", "The name cannot contain a slash.");

  const suggestion = useEditorialSuggestion({
    kind: "homepage", name: draft.siteName, existing: draft.heroSubtitle, locale
  }, text => edit("heroSubtitle", text), !modelTab);

  function edit(name: keyof typeof draft, value: string) {
    setNotice("");
    setError(false);
    setInvalid("");
    setDraft(prev => ({ ...prev, [name]: value }));
  }

  function field(name: keyof typeof draft) {
    return {
      name, value: draft[name],
      "aria-invalid": name === invalid,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        edit(name, event.currentTarget.value);
      }
    };
  }

  useLayoutEffect(() => {
    const sync = () => setModelTab(window.location.hash === "#description-model");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  function switchTab(model: boolean) {
    history.replaceState(history.state, "", location.pathname + location.search + (model ? "#description-model" : ""));
    setModelTab(model);
  }

  function reset() {
    setDraft(saved);
    setNotice("");
    setInvalid("");
    setError(false);
    setResetting(false);
  }

  async function save(form: HTMLFormElement) {
    if (busy || !dirty) return;
    for (const el of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input,textarea")) {
      const reason = el.required && !el.value.trim() ? required : el.validity.patternMismatch ? slash : "";
      if (!reason) continue;
      el.closest("details")?.setAttribute("open", "");
      setInvalid(el.name);
      el.focus();
      setError(true);
      setNotice(el.name === "heroSubtitle" ? t("请填写网站介绍。", "Enter a site description.") :
        (el.labels?.[0]?.textContent || "") + t("：", ": ") + reason);
      return;
    }
    setBusy(true);
    setError(false);
    setNotice("");
    try {
      await saveSettingsAction(new FormData(form));
      const committed = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.trim()])) as typeof draft;
      setSaved(committed);
      setDraft(committed);
      setNotice(t("已保存到网站。", "Published."));
    } catch {
      setError(true);
      setNotice(t("未能保存。请检查登录状态后重试。", "Could not save. Check your session and try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={page} className={css.workspace} onKeyDown={event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (event.repeat || document.querySelector("dialog[open]")) return;
        const form = modelTab ? page.current?.querySelector<HTMLFormElement>("#description-model form") : general.current;
        if (form?.querySelector('button[type="submit"]:enabled')) form.requestSubmit();
      }
    }}>
      <header className={s.head}>
        <h1>{t("网站设置", "Settings")}</h1>
        <div className={s.tabs} role="group" aria-label={t("设置分区", "Settings section")}>
          <button type="button" aria-pressed={!modelTab} onClick={() => switchTab(false)}>
            {t("常规", "General")}{modelTab && dirty && <span className={css.dirty} role="img" aria-label={unsaved} title={unsaved}/>}
          </button>
          <button type="button" aria-pressed={modelTab} onClick={() => switchTab(true)}>
            {t("大模型设置", "AI assistance")}{!modelTab && modelDirty && <span className={css.dirty} role="img" aria-label={unsaved} title={unsaved}/>}
          </button>
        </div>
      </header>
      <form hidden={modelTab} ref={general} noValidate onSubmit={event => { event.preventDefault(); void save(event.currentTarget); }}>
        <div className={s.settings}>
          <div className={css.editor}>
            <fieldset className={s.paper} disabled={busy}>
              <h2 className={css.editorTitle}>{t("首页", "Homepage")}</h2>
              <div className={s.pair}>
                <label>{t("左上角 · 中文", "Brand · Chinese")}<input {...field("brandZh")} onFocus={() => setPreviewEn(false)} maxLength={28} pattern="[^/]+" required /></label>
                <label>{t("左上角 · 英文", "Brand · English")}<input {...field("brandEn")} onFocus={() => setPreviewEn(true)} maxLength={36} pattern="[^/]*"/></label>
              </div>
              <div className={s.pair}>
                <label>{t("首页大标题", "Headline")}<input {...field("heroTitle")} maxLength={28} required /></label>
                <label>{t("精选栏标题", "Featured label")}<input {...field("featuredSectionTitle")} onFocus={() => setPreviewEn(false)} maxLength={16} required /></label>
              </div>
              <label>{t("首次访问时的主题", "First visit theme")}
                <select {...field("defaultTheme")}><option value="light">{t("浅色", "Light")}</option><option value="dark">{t("深色", "Dark")}</option></select>
              </label>
              <h2>{t("搜索与分享", "Search and sharing")}</h2>
              <label>{t("网站名称", "Site name")}<input {...field("siteName")} maxLength={60} required /></label>
              <div className={editorial.field}>
                <div className={editorial.heading}>
                  <label htmlFor="site-description">{t("网站介绍", "Site description")}</label>
                  <small aria-hidden="true">{draft.heroSubtitle.length} / 240</small>
                  {suggestion.button}
                </div>
                <textarea id="site-description" {...field("heroSubtitle")} rows={3} maxLength={240} required />
              </div>
              <details>
                <summary>{t("页脚引言与后台名称", "Footer quote and dashboard name")}</summary>
                <label>{t("引言来源", "Quote source")}<select {...field("secondaryEntrySource")}><option value="jinrishici">{t("今日诗词", "Jinrishici")}</option><option value="hitokoto">{t("一言", "Hitokoto")}</option></select></label>
                <label>{t("暂时无法获取引言时显示", "Fallback quote")}<textarea {...field("secondaryEntryFallback")} rows={2}/></label>
                <label>{t("后台名称", "Dashboard name")}<input {...field("adminBranding")} required maxLength={40}/></label>
              </details>
            </fieldset>
            <div className={css.commit}>
              <button className={s.primary} type="submit" disabled={busy || !dirty} aria-keyshortcuts="Control+s Meta+s">
                {busy ? t("保存中…", "Saving…") : t("保存修改", "Save changes")}
              </button>
              <button type="button" className={s.secondary} disabled={busy || !dirty}
                onClick={() => changed.length > 1 ? setResetting(true) : reset()}>
                {t("撤销改动", "Discard edits")}
              </button>
              <span role={error ? "alert" : "status"} data-error={error}>
                {notice || (dirty && !busy ? t("未保存", "Unsaved") : "")}
              </span>
            </div>
          </div>
          <aside className={s.previews}>
            <div className={s.previewHeading}>
              <h2>{t("首页预览", "Homepage preview")}</h2>
              <div className={s.tabs} role="group" aria-label={t("预览语言", "Preview language")}>
                <button type="button" aria-pressed={!previewEn} onClick={() => setPreviewEn(false)}>中文</button>
                <button type="button" aria-pressed={previewEn} onClick={() => setPreviewEn(true)}>EN</button>
              </div>
            </div>
            <div data-theme={draft.defaultTheme} className={s.homePreview}>
              <small>{previewEn && draft.brandEn.trim() || draft.brandZh}</small>
              <strong>{draft.heroTitle}</strong>
              <div>✳　{previewEn ? "Editor's pick" : draft.featuredSectionTitle}</div>
            </div>
            <h2>{t("搜索结果预览", "Search preview")}</h2>
            <div className={s.snippet}>
              <small>{origin}</small>
              <strong>{publicTitle(previewEn)}</strong>
              <p>{directoryDescription(draft.heroSubtitle, previewEn)}</p>
            </div>
          </aside>
        </div>
      </form>
      <div hidden={!modelTab}>
        <ModelDirtyContext.Provider value={setModelDirty}>{children}</ModelDirtyContext.Provider>
      </div>
      {suggestion.dialog}
      {resetting && <ConfirmDialog
        title={t("撤销常规设置的改动？", "Discard general settings edits?")}
        description={t(`将把 ${changed.length} 处改动恢复到上次保存的内容。`, `This restores ${changed.length} fields to their last saved values.`)}
        confirmLabel={t("撤销改动", "Discard edits")} cancelLabel={t("继续编辑", "Keep editing")}
        onConfirm={reset} onCancel={() => setResetting(false)} destructive />}
      {leave && <ConfirmDialog
        title={t("放弃修改并离开？", "Discard changes and leave?")}
        description={dirty && modelDirty ? t("常规设置和大模型设置都有未保存的修改。", "General and AI settings both have unsaved changes.")
          : modelDirty ? t("大模型设置有未保存的修改。", "Your AI settings have unsaved changes.")
          : t("常规设置有未保存的修改。", "Your general settings have unsaved changes.")}
        confirmLabel={t("放弃并离开", "Discard and leave")} cancelLabel={t("继续编辑", "Keep editing")}
        onConfirm={leave} onCancel={stay} destructive busy={busy} />}
    </div>
  );
}
