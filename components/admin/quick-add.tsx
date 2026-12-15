"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { normalizeWebsiteUrl } from "@/lib/link-editor";
import type { AdminLocale } from "@/lib/admin-locale";
import type { CategoryRecord } from "@/lib/types";
import { SiteEditor } from "./site-editor";
import { StudioNotice } from "./studio-notice";
import c from "./operations.module.css";
import s from "./studio.module.css";

export function QuickAdd({ categories, locale, first = false }: {
  first?: boolean;
  categories: Pick<CategoryRecord, "id" | "name">[]; locale: AdminLocale;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [batchText, setBatchText] = useState<string>();
  const [error, setError] = useState(false);
  const [message, setMessage] = useState("");
  const zh = locale === "zh";
  const close = useCallback((notice?: string) => {
    setAddress(null);
    setBatchText(undefined);
    if (notice) {
      if (input.current) input.current.value = "";
      setMessage(notice);
      router.refresh();
    }
    requestAnimationFrame(() => input.current?.focus({ preventScroll:true }));
  }, [router]);

  return <>
    <form className={c.quick} onSubmit={event => {
      event.preventDefault();
      const value = input.current!.value.trim();
      if (value && !normalizeWebsiteUrl(value)) {
        setError(true);
        input.current?.focus();
        return;
      }
      setMessage("");
      setAddress(value);
    }}>
      <svg width="21" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.9" fill="none" strokeLinecap="round" aria-hidden="true">
        <path d="M9.5 14.5l5-5m-2.6-3.6 2.1-2.1a4.4 4.4 0 0 1 6.2 6.2l-4.4 4.4a4.4 4.4 0 0 1-5.6.5m1.9 3.2L10 20.2A4.4 4.4 0 0 1 3.8 14l4.4-4.4a4.4 4.4 0 0 1 5.6-.5"/>
      </svg>
      <input ref={input} name="url" inputMode="url" autoComplete="off" spellCheck={false} autoCapitalize="off"
        enterKeyHint="next" maxLength={4096} aria-invalid={error} aria-describedby={error ? "quick-error" : undefined}
        placeholder={zh ? "粘贴网址，开始收录" : "Paste a URL to start"} aria-label={zh ? "要收录的网址" : "Site URL"}
        onPaste={event => {
          const text = event.clipboardData.getData("text").trim();
          const multiple = /[\r\n]/.test(text);
          if (!multiple && !normalizeWebsiteUrl(text)) return;
          const field = event.currentTarget;
          if (!multiple && (field.selectionStart !== 0 || field.selectionEnd !== field.value.length)) return;
          event.preventDefault();
          setError(false);
          setMessage("");
          if (multiple) setBatchText(text);
          else field.value = text;
          setAddress(multiple ? "" : text);
        }}
        onChange={() => { setError(false); setMessage(""); }} />
      <button type="button" className={c.batch} onClick={() => {
        setBatchText(input.current?.value ?? "");
        setAddress("");
        setError(false);
        setMessage("");
      }}>{zh ? "批量收录" : "Add multiple"}</button>
      <button type="submit" className={s.primary}>
        <svg width="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M10 3v14M3 10h14"/></svg>
        {zh ? "新增站点" : "Add site"}
      </button>
    </form>
    {error && <p role="alert" id="quick-error" className={c.quickError}>{zh ? "请输入完整网址或域名，例如 example.com。" : "Enter a website or domain, e.g. example.com."}</p>}
    {message && <StudioNotice locale={locale} message={message} onDismiss={() => setMessage("")} />}
    {address !== null && <SiteEditor locale={locale} site={null} categories={categories}
      categoryId={first && categories.length===1 ? categories[0].id : ""}
      autoStart batchText={batchText} prefillUrl={address} featured={first} onClose={close}/>}
  </>;
}
