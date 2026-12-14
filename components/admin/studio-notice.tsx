"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AdminLocale } from "@/lib/admin-locale";
import css from "./studio-notice.module.css";

export function StudioNotice({ message, locale, onDismiss, children }: {
  message: string; locale: AdminLocale; onDismiss: () => void; children?: ReactNode;
}) {
  const dismiss = useRef(onDismiss);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => { dismiss.current = onDismiss; }, [onDismiss]);
  useEffect(() => {
    if (hovered || focused) return;
    const timer = window.setTimeout(() => dismiss.current(), children ? 5600 : 3600);
    return () => window.clearTimeout(timer);
  }, [message, hovered, focused, children]);
  return (
    <div className={css.notice} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}>
      <span className={css.mark} aria-hidden="true" />
      <span role="status">{message}</span>
      {children}
      <button type="button" className={css.dismiss} onClick={onDismiss}
        aria-label={locale === "zh" ? "关闭提示" : "Dismiss notification"}>
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m3 3 10 10 M3 13 13 3"/></svg>
      </button>
    </div>
  );
}
