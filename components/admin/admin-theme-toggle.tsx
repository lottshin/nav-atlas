"use client";

import { useEffect, useState } from "react";

import s from "./studio.module.css";
import { MoonIcon, SunIcon } from "@/components/icons";
import type { AdminLocale } from "@/lib/admin-locale";
import { ADMIN_THEME_COOKIE, ADMIN_THEME_STORAGE_KEY, resolveAdminTheme } from "@/lib/admin-theme";
import type { ThemeMode } from "@/lib/types";

type AdminThemeToggleProps = {
  initialTheme: ThemeMode;
  locale: AdminLocale;
  compact?: boolean;
};

function applyAdminTheme(theme: ThemeMode) {
  document.documentElement.dataset.theme = theme;
  try { window.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, theme); } catch { /* Preference remains in the cookie. */ }
  document.cookie = `${ADMIN_THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
}

export function AdminThemeToggle({ initialTheme, locale, compact = false }: AdminThemeToggleProps) {
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);
  const isZh = locale === "zh";

  useEffect(() => {
    const nextTheme = resolveAdminTheme(document.documentElement.dataset.theme, initialTheme);
    setTheme(nextTheme);
    applyAdminTheme(nextTheme);
  }, [initialTheme]);

  const toggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    applyAdminTheme(nextTheme);
  };

  const nextModeLabel = theme === "light" ? (isZh ? "切到暗色" : "Switch to dark") : isZh ? "切到亮色" : "Switch to light";

  return (
    <button
      type="button"
      className={s.tool}
      onClick={toggleTheme}
      aria-label={isZh ? "切换后台主题" : "Toggle admin theme"}
      aria-pressed={theme === "dark"}
      title={nextModeLabel}
    >
      {theme === "light" ? <MoonIcon width={21} height={21}/> : <SunIcon width={21} height={21}/>}
      {!compact && nextModeLabel}
    </button>
  );
}
