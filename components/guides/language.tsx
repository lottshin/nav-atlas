"use client";

import { publicTitle } from "@/lib/site-brand";
import { PublicThemeButton } from "@/components/theme/public-theme-button";
import { usePublicTheme } from "@/components/theme/theme-sync";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import s from "./guides.module.css";

export function GuideControls({ en, children }: { en: boolean; children?: ReactNode }) {
  const router = useRouter();
  const { theme, toggleTheme } = usePublicTheme();
  function switchLanguage() {
    document.cookie = "nav-language=" + (en ? "zh" : "en") + "; Path=/; Max-Age=31536000; SameSite=Lax";
    document.title = publicTitle(!en);
    const url = new URL(location.href);
    if (url.searchParams.has("lang")) {
      url.searchParams.set("lang", en ? "zh" : "en");
      router.replace(url.pathname + url.search, { scroll: false });
    } else router.refresh();
  }
  return <div className={s.tools}>
    {children}
    <button type="button" onClick={switchLanguage} aria-label={en ? "切换到中文" : "Switch to English"}>{en ? "中文" : "EN"}</button>
    <PublicThemeButton en={en} theme={theme} toggleTheme={toggleTheme} />
  </div>;
}
