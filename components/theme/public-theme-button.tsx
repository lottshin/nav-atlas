import { MoonIcon, SunIcon } from "@/components/icons";
import type { ThemeMode } from "@/lib/types";
import styles from "./public-theme.module.css";

export function PublicThemeButton({ en, theme, toggleTheme }: {
  en: boolean; theme: ThemeMode; toggleTheme: () => void;
}) {
  const label = en ? "Toggle theme" : "切换主题";
  function switchTheme() {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      toggleTheme();
      return;
    }
    document.startViewTransition(toggleTheme);
  }
  return <button type="button" onClick={switchTheme} aria-label={label} title={label} aria-pressed={theme === "dark"}>
    <SunIcon className={styles.sun} /><MoonIcon className={styles.moon} />
  </button>;
}
