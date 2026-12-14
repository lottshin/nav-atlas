"use client";

import { useLayoutEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { ADMIN_THEME_COOKIE, resolveAdminTheme } from "@/lib/admin-theme";
import type { ThemeMode } from "@/lib/types";

const NAV_THEME_STORAGE_KEY = "nav-theme";

export function usePublicTheme(initial: ThemeMode = "light") {
  const [theme, setTheme] = useState(initial);
  useLayoutEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try { window.localStorage.setItem(NAV_THEME_STORAGE_KEY, next); } catch { /* Storage may be disabled. */ }
  }

  return { theme, toggleTheme };
}

function readCookie(name: string) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function resolvePathTheme(pathname: string) {
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");

  if (!isAdmin) {
    const fallback = resolveAdminTheme(document.documentElement.dataset.defaultTheme);
    try {
      return resolveAdminTheme(window.localStorage.getItem(NAV_THEME_STORAGE_KEY), fallback);
    } catch {
      return fallback;
    }
  }

  return resolveAdminTheme(readCookie(ADMIN_THEME_COOKIE), "light");
}

export function ThemeSync() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolvePathTheme(pathname ?? "/");
  }, [pathname]);

  return null;
}
