"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { logoutAction } from "@/app/admin/actions";
import { AdminLocaleSwitcher } from "./admin-locale-switcher";
import { AdminThemeToggle } from "./admin-theme-toggle";
import { SubmitButton } from "./submit-button";
import { ArrowUpRightIcon, SiteIcon } from "@/components/icons";
import type { AdminLocale } from "@/lib/admin-locale";
import type { StorageMode, ThemeMode } from "@/lib/types";
import s from "./studio.module.css";

type Props = {
  branding: string;
  locale: AdminLocale;
  theme: ThemeMode;
  storageMode: StorageMode;
  children: ReactNode;
};

export function AdminShell({ branding, locale, theme, storageMode, children }: Props) {
  const path = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const t = (zh:string, en:string) => locale === "zh" ? zh : en;
  const here = path + (params.size ? "?" + params : "");
  const pages = [
    ["/admin", t("工作台", "Overview"), "grid"],
    ["/admin/links", t("网站管理", "Sites"), "compass"],
    ["/admin/links?featured=true", t("首页精选", "Featured"), "spark"],
    ["/admin/categories", t("分类", "Categories"), "layers"],
    ["/admin/guides", t("专题策展", "Guides"), "book"],
  ];
  const maintenance = [
    ["/admin/health", t("链接巡检", "Link checks"), "check"],
    ["/admin/seo", t("搜索与曝光", "SEO & traffic"), "search"],
    ["/admin/settings", t("网站设置", "Settings"), "palette"]
  ];
  const more = [
    ["/admin/directory", t("网站索引", "Site index"), "note"],
    ["/admin/import", t("批量导入", "Import"), "book"],
    ["/admin/metadata", t("网页信息", "Page details"), "note"],
    ...(storageMode === "database" ? [
      ["/admin/tags", t("标签", "Tags"), "ticket"],
      ["/admin/collections", t("合集", "Collections"), "layers"],
      ["/admin/views", t("保存的视图", "Saved views"), "grid"],
      ["/admin/tasks", t("后台任务", "Jobs"), "terminal"]
    ] : [])
  ];
  const active = path === "/admin/links" && params.get("featured") === "true" ? "/admin/links?featured=true" : path.startsWith("/admin/guides/") ? "/admin/guides" : path;

  useEffect(() => { setOpen(false); }, [here]);

  useEffect(() => {
    if (!open) return;
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      menu.current?.focus();
    }
    const desktop = window.matchMedia("(min-width: 901px)");
    function closeOnResize() { if (desktop.matches) setOpen(false); }
    window.addEventListener("keydown", escape);
    desktop.addEventListener("change", closeOnResize);
    return () => {
      window.removeEventListener("keydown", escape);
      desktop.removeEventListener("change", closeOnResize);
    };
  }, [open]);

  function nav([href, label, icon]: string[]) {
    return <Link key={href} className={s.item} href={href} prefetch={false}
      aria-current={active === href ? "page" : undefined} onClick={() => setOpen(false)}>
      <SiteIcon name={icon} width={19} />{label}
    </Link>;
  }

  return (
    <div className={s.studio} lang={locale === "zh" ? "zh-CN" : "en"}>
      <header className={s.top}>
        <button type="button" ref={menu} className={s.menu} aria-controls="studio-menu" aria-expanded={open}
          onClick={() => setOpen(!open)} aria-label={t("导航菜单", "Navigation")}>
          <svg width="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d={open ? "M5 5l14 14M5 19 19 5" : "M3 6h18M3 12h18M3 18h18"}/></svg>
        </button>
        <Link className={s.brand} href="/admin">
          <svg viewBox="0 0 38 32" width="31" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round">
            <path d="M2 7 13 2 25 7 36 2V25L25 30 13 25 2 30Z M13 2V25M25 7V30" />
            <path d="M5 15 10 12M16 12 22 15M28 15 33 12" strokeWidth="4" />
          </svg>
          <span>{branding}</span>
        </Link>
        <div className={s.tools}>
          <AdminLocaleSwitcher locale={locale} returnTo={here} compact />
          <AdminThemeToggle initialTheme={theme} locale={locale} compact />
          <Link href="/" target="_blank" rel="noopener" className={s.visit} aria-label={t("查看网站", "View site")}>
            <span>{t("查看网站", "View site")}</span><ArrowUpRightIcon width={18}/>
          </Link>
        </div>
      </header>
      {open && <button type="button" className={s.veil} onClick={() => setOpen(false)} aria-label={t("关闭菜单","Close menu")}/>}
      <nav id="studio-menu" data-open={open} className={s.side} aria-label={t("后台导航", "Admin")}>
        {pages.map(nav)}
        <div className={s.divider} />
        {maintenance.map(nav)}
        <details key={active} open={more.some(([href]) => active === href)}>
          <summary>
            <svg viewBox="0 0 24 24" width="19" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>
            </svg>
            {t("更多工具", "More tools")}
            <svg viewBox="0 0 20 20" width="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="m5 8 5 5 5-5"/>
            </svg>
          </summary>
          {more.map(nav)}
          <a href="/api/admin/export" download className={s.item}>
            <SiteIcon name="code" width={19} />{t("导出备份", "Export data")}
          </a>
        </details>
        <form action={logoutAction}>
          <SubmitButton className={s.logout} pendingLabel={t("退出中…", "Signing out…")}>
            <svg viewBox="0 0 24 24" width="19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">
              <path d="M11 4H4v16h7m-1-8h11m-4-4 4 4-4 4"/>
            </svg>
            {t("退出登录", "Sign out")}
          </SubmitButton>
        </form>
      </nav>
      <div className={s.body} inert={open}>{children}</div>
    </div>
  );
}
