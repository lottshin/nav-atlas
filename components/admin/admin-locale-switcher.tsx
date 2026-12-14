"use client";

import { setAdminLocaleAction } from "@/app/admin/actions";
import type { AdminLocale } from "@/lib/admin-locale";
import s from "./studio.module.css";

type AdminLocaleSwitcherProps = {
  locale: AdminLocale;
  returnTo: string;
  compact?: boolean;
};

export function AdminLocaleSwitcher({ locale, returnTo, compact = false }: AdminLocaleSwitcherProps) {
  const nextLocale = locale === "zh" ? "en" : "zh";
  const label = nextLocale === "en" ? "Switch to English" : "切换到中文";
  return (
    <form action={setAdminLocaleAction}>
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="locale" value={nextLocale} />
      <button type="submit" className={s.tool} aria-label={label} title={label}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 5h13M8.5 2.5V5M12.5 5C11 10.7 7.5 14.1 3 16.5M5 8.5q2.2 4.3 6.2 6.3"/>
          <path d="M12 21.5 17 10l5 11.5M13.7 18h6.6"/>
        </svg>
        {!compact && label}
      </button>
    </form>
  );
}
