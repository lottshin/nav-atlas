"use client";

import { useRef, useState } from "react";
import { ControlIcon } from "@/components/admin/control-icon";
import s from "./guides.module.css";

export function ShareGuide({ slug, en, title, version }: {
  slug: string; en: boolean; title: string; version: number;
}) {
  const t = (zh: string, english: string) => en ? english : zh;
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [native, setNative] = useState(false);
  const [url, setUrl] = useState("");
  const [portrait, setPortrait] = useState(true);
  const path = "/guides/" + slug;
  const locale = en ? "en" : "zh";
  const poster = path + "/print?format=" + (portrait ? "poster" : "card") + "&lang=" + locale + "&v=3-" + version;
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); }
    catch { setFallback(true); }
  }
  return <>
    <button className={s.share} type="button" aria-haspopup="dialog" onClick={() => {
      setCopied(false);
      setFallback(false);
      setFailed(false);
      setPortrait(true);
      setNative(typeof navigator.share === "function");
      setUrl(new URL(path + "?lang=" + locale, location.origin).href);
      setOpen(true);
      dialog.current?.showModal();
    }}><ControlIcon name="up" size={16}/>{t("分享", "Share")}</button>
    <dialog ref={dialog} className={s.shareSheet} aria-labelledby="share-title"
      onClose={() => setOpen(false)} onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <div>
        <header><h2 id="share-title">{t("分享专题","Share guide")}</h2>
          <button aria-label={t("关闭","Close")} onClick={() => dialog.current?.close()}><ControlIcon name="close"/></button>
        </header>
        <div className={s.formats} role="group" aria-label={t("图片比例","Image format")}>
          {[true,false].map(vertical => <button key={String(vertical)} aria-pressed={vertical===portrait}
            onClick={() => { setPortrait(vertical); setFailed(false); }}>
            {vertical ? t("竖版海报","Poster") : t("横版卡片","Card")}
          </button>)}
        </div>
        {open && !failed && <div className={s.print}>
          <img key={poster} src={poster} width={portrait?1080:1200} height={portrait?1440:630} alt={title} onError={() => setFailed(true)}/>
        </div>}
        {failed && <p role="status">{t("海报未能加载，仍可分享链接。","Poster unavailable. You can still share the link.")}</p>}
        {fallback && <input aria-label={t("专题链接","Guide URL")} value={url} readOnly onFocus={e => e.target.select()}/>}
        <footer>
          <button onClick={copy}><ControlIcon name="copy" size={16}/>{copied ? t("已复制","Copied") : t("复制链接","Copy link")}</button>
          {!failed && <a download href={poster + "&download=1"}><ControlIcon name="down" size={16}/>{portrait ? t("保存海报","Save poster") : t("保存卡片","Save card")}</a>}
        </footer>
        {native && <button className={s.native} onClick={async () => {
          try { await navigator.share({ title, url }); }
          catch (e) { if ((e as Error).name !== "AbortError") setFallback(true); }
        }}>{t("分享到其他应用","Share to another app")}</button>}
      </div>
    </dialog>
  </>;
}
