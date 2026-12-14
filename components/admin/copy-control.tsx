"use client";

import { useEffect, useRef, useState } from "react";
import { ControlIcon } from "./control-icon";
import css from "./description-settings.module.css";

export function CopyControl({ read, en, label, compact }: {
  read: () => string; en: boolean; label: string; compact?: boolean;
}) {
  const [status, setStatus] = useState<"idle" | "done" | "error">("idle");
  const serial = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => { serial.current++; window.clearTimeout(timer.current); }, []);
  async function copy() {
    const ticket = ++serial.current;
    window.clearTimeout(timer.current);
    try {
      const text = read();
      if (!text) return;
      await navigator.clipboard.writeText(text);
      if (ticket === serial.current) setStatus("done");
    } catch {
      if (ticket === serial.current) setStatus("error");
    }
    if (ticket === serial.current) timer.current = window.setTimeout(() => setStatus("idle"), 2200);
  }
  const message = status === "done" ? (en ? "Copied" : "已复制") :
    status === "error" ? (en ? "Copy failed" : "复制失败") : (en ? "Copy" : "复制");
  return <button type="button" className={css.copy} data-state={status} title={label}
    aria-label={status === "idle" ? label : message} onClick={copy}>
    <ControlIcon size={15} name={status === "done" ? "check" : "copy"} />
    <span aria-live="polite">{compact && status === "idle" ? "" : message}</span>
  </button>;
}
