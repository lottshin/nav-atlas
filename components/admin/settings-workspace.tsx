"use client";

import { useState } from "react";
import { saveSettingsAction } from "@/app/admin/actions";
import { SubmitButton } from "./submit-button";
import { displayBrand, homeTitle } from "@/lib/site-brand";
import type { AdminLocale } from "@/lib/admin-locale";
import type { SiteSettingsRecord } from "@/lib/types";
import s from "./studio.module.css";

export function SettingsWorkspace({ settings, locale, origin }: {
  settings: SiteSettingsRecord; locale: AdminLocale; origin: string;
}) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const brand = displayBrand(settings);
  const defaults = {
    brandZh: brand.zh, brandEn: brand.en, siteName: settings.siteName, heroTitle: brand.title,
    heroSubtitle: settings.heroSubtitle, featuredSectionTitle: brand.featured,
    defaultTheme: settings.defaultTheme, adminBranding: settings.adminBranding,
    secondaryEntrySource: settings.secondaryEntrySource, secondaryEntryFallback: settings.secondaryEntryFallback
  };
  const [draft, setDraft] = useState(defaults);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  function field(name: keyof typeof draft) {
    return {
      name, value: draft[name],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const value = event.currentTarget.value;
        setNotice("");
        setDraft(prev => ({ ...prev, [name]: value }));
      }
    };
  }
  const label = homeTitle(draft.siteName.trim(), draft.heroTitle.trim(), draft.brandZh.trim());
  return (
    <form action={async form => {
      setBusy(true);
      try {
        await saveSettingsAction(form);
        setNotice(t("已保存到网站。", "Published."));
      } catch {
        setNotice(t("未能保存。检查登录状态后再试。", "Could not save. Check your session and try again."));
      } finally {
        setBusy(false);
      }
    }}>
      <header className={s.head}>
        <div><h1>{t("外观与搜索", "Site & search")}</h1>
          <p>{t("预览首页和搜索结果，确认后保存。", "Check the preview before saving.")}</p></div>
        <SubmitButton className={s.primary} pendingLabel={t("保存中…", "Saving…")}>{t("保存修改", "Save changes")}</SubmitButton>
      </header>
      <div className={s.settings}>
        <fieldset className={s.paper} disabled={busy}>
          <h2>{t("首页", "Homepage")}</h2>
          <div className={s.pair}>
            <label>{t("左上角 · 中文", "Brand · Chinese")}<input {...field("brandZh")} maxLength={28} pattern="[^/]+" required /></label>
            <label>{t("左上角 · 英文", "Brand · English")}<input {...field("brandEn")} maxLength={36} pattern="[^/]*"/></label>
          </div>
          <div className={s.pair}>
            <label>{t("首页大标题", "Headline")}<input {...field("heroTitle")} maxLength={28} required /></label>
            <label>{t("精选栏标题", "Featured label")}<input {...field("featuredSectionTitle")} maxLength={16} required /></label>
          </div>
          <label>{t("首次访问时的主题", "First visit theme")}
            <select {...field("defaultTheme")}><option value="light">{t("浅色", "Light")}</option><option value="dark">{t("深色", "Dark")}</option></select>
          </label>
          <h2>{t("搜索与分享", "Search and sharing")}</h2>
          <label>{t("网站名称", "Site name")}<input {...field("siteName")} maxLength={60} required /></label>
          <label>{t("网站介绍", "Site description")}<textarea {...field("heroSubtitle")} rows={3} maxLength={240} required /></label>
          <details>
            <summary>{t("页脚引言与后台名称", "Footer quote and dashboard name")}</summary>
            <label>{t("引言来源", "Quote source")}<select {...field("secondaryEntrySource")}><option value="jinrishici">{t("今日诗词", "Jinrishici")}</option><option value="hitokoto">{t("一言", "Hitokoto")}</option></select></label>
            <label>{t("暂时无法获取引言时显示", "Fallback quote")}<textarea {...field("secondaryEntryFallback")} rows={2}/></label>
            <label>{t("后台名称", "Dashboard name")}<input {...field("adminBranding")} required maxLength={40}/></label>
          </details>
        </fieldset>
        <aside className={s.previews}>
          <h2>{t("首页预览", "Homepage preview")}</h2>
          <div data-theme={draft.defaultTheme} className={s.homePreview}>
            <small>{draft.brandZh}</small>
            <strong>{draft.heroTitle}</strong>
            <div>✳　{draft.featuredSectionTitle}</div>
          </div>
          <h2>{t("搜索结果预览", "Search preview")}</h2>
          <div className={s.snippet}>
            <small>{origin}</small>
            <strong>{label}</strong>
            <p>{draft.heroSubtitle}</p>
          </div>
          <div className={s.actions}>
            <SubmitButton className={s.primary} pendingLabel={t("保存中…", "Saving…")}>{t("保存修改", "Save changes")}</SubmitButton>
            <button type="button" className={s.secondary} disabled={busy} onClick={() => { setDraft(defaults); setNotice(""); }}>{t("撤销改动", "Discard edits")}</button>
          </div>
          <p role="status" className={s.tip}>{notice}</p>
        </aside>
      </div>
    </form>
  );
}
