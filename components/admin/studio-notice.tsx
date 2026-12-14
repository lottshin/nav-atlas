"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AdminLocale } from "@/lib/admin-locale";
import css from "./studio-notice.module.css";

export function StudioNotice({ message, locale, onDismiss, children, undo }: {
  message: string; locale: AdminLocale; onDismiss: () => void; children?: ReactNode; undo?: () => Promise<void>;
}) {
  const dismiss = useRef(onDismiss);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [state, setState] = useState<"idle" | "pending" | "done" | "failed">("idle");
  const zh = locale === "zh";
  const available = undo && state === "idle";
  useEffect(() => { setState("idle"); }, [message, undo]);
  async function restore() {
    if (!undo || !available) return;
    setState("pending");
    try { await undo(); setState("done"); }
    catch { setState("failed"); }
  }
  useEffect(() => { dismiss.current = onDismiss; }, [onDismiss]);
  useEffect(() => {
    if (hovered || focused || state === "pending") return;
    const timer = window.setTimeout(() => dismiss.current(), available ? 10000 : children ? 5600 : 3600);
    return () => window.clearTimeout(timer);
  }, [message, hovered, focused, children, available, state, undo]);
  return (
    <div className={css.notice} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}>
      <span className={css.mark} aria-hidden="true" />
      <span role="status">{state === "failed" ? (zh ? "无法撤销，请刷新后核对最新内容。" : "Could not undo. Refresh and check the latest changes.")
        : state === "done" ? (zh ? "已撤销" : "Undone") : state === "pending" ? (zh ? "正在撤销…" : "Undoing…") : message}</span>
      {available && <button type="button" onClick={restore}>{zh ? "撤销" : "Undo"}</button>}
      {children}
      <button type="button" className={css.dismiss} onClick={onDismiss}
        aria-label={locale === "zh" ? "关闭提示" : "Dismiss notification"}>
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m3 3 10 10 M3 13 13 3"/></svg>
      </button>
    </div>
  );
}
