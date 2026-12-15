"use client";

import { ControlIcon } from "@/components/admin/control-icon";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SearchIcon, SiteIcon } from "@/components/icons";
import type { CommandItemRecord } from "@/lib/types";
import { getDomain } from "@/lib/utils";
import css from "./studio-search.module.css";

type Entry = { href: string; title: string; icon: string; hint: string };
type Props = { pages: string[][]; en: boolean; onOpen: () => void };

export function StudioSearch({ pages, en, onOpen }: Props) {
  const t = (zh: string, english: string) => en ? english : zh;
  const [open, setOpen] = useState(false);
  const [mac, setMac] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    function shortcut(event: KeyboardEvent) {
      if (!event.metaKey && !event.ctrlKey || event.key.toLowerCase() !== "k" || event.altKey || event.isComposing) return;
      if (!open && document.querySelector("dialog[open]")) return;
      event.preventDefault();
      if (!event.repeat) button.current?.click();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [open]);

  return <>
    <button ref={button} type="button" aria-haspopup="dialog" aria-keyshortcuts="Meta+k Control+k"
      aria-label={t("搜索网站和后台功能", "Search sites and tools")} className={css.trigger}
      onClick={() => { onOpen(); setOpen(!open); }}>
      <SearchIcon width={18}/><span>{t("快速查找", "Quick find")}</span><kbd>{mac ? "⌘ K" : "Ctrl K"}</kbd>
    </button>
    {open && <Finder pages={pages} en={en} close={() => setOpen(false)} />}
  </>;
}

function Finder({ pages, en, close }: Omit<Props, "onOpen"> & { close: () => void }) {
  const router = useRouter();
  const t = (zh: string, english: string) => en ? english : zh;
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState("");
  const [cursor, setCursor] = useState(0);
  const [found, setFound] = useState<{ key: string; sites: Entry[]; failed?: boolean }>();
  const term = value.trim();
  const key = new URLSearchParams({ mode: "commands", q: term.split(/[?#]/)[0], lang: en ? "en" : "zh" }).toString();
  const ready = found?.key === key;
  const actions = [
    ["/admin/links?new=1", t("新增站点", "Add site"), "compass"],
    ["/admin/links?newCategory=1", t("新增分类", "Add category"), "layers"],
    ["/admin/guides?new=1", t("写专题", "New guide"), "book"],
    ["/admin/settings#description-model", t("大模型设置", "AI assistance"), "spark"]
  ];
  const reports = [
    ["/admin/traffic?view=engagement", t("点击与搜索 · 选题工作台", "Engagement · Plan a guide"), "chart"],
    ["/admin/traffic?view=audience", t("访客画像 · 地域统计", "Audience · Locations"), "globe"],
    ["/admin/seo?view=performance", t("搜索表现", "Search performance"), "search"],
    ["/admin/seo?view=indexing", t("收录复查", "Indexing"), "search"]
  ];
  const pageHits = (term ? [...actions, ...pages, ...reports] : [...actions, pages[1], pages[4]])
    .filter(([, name]) => name.toLowerCase().includes(term.toLowerCase()))
    .map(([href,title,icon]) => ({href,title,icon,hint:t("前往", "Open")}));
  const results = [...pageHits, ...(term && ready ? found.sites : [])];
  const active = Math.min(cursor, results.length - 1);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector("input")?.focus();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (!term) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/directory?" + key, { signal:controller.signal });
        if (!response.ok) throw Error();
        const rows: CommandItemRecord[] = await response.json();
        if (!controller.signal.aborted) setFound({ key, sites:rows.slice(0,10).map(row => ({
          href:"/admin/links?edit=" + encodeURIComponent(row.id.slice("link-".length)),
          title:row.label, icon:"globe", hint:row.href ? getDomain(row.href) : row.hint
        })) });
      } catch {
        if (!controller.signal.aborted) setFound({ key, sites:[], failed:true });
      }
    }, 160);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [key, term]);
  useEffect(() => {
    dialog.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
  }, [active]);
  function select(item: Entry) {
    close();
    if (!window.dispatchEvent(new CustomEvent("studio:navigate", { cancelable: true, detail: item.href }))) return;
    if (location.pathname === "/admin/settings" && item.href.startsWith("/admin/settings")) {
      window.location.hash = item.href.split("#")[1] || "";
      return;
    }
    router.push(item.href);
  }
  return (
    <dialog className={css.finder} ref={dialog} aria-label={t("快速查找", "Quick find")}
      onCancel={e => { e.preventDefault(); close(); }}
      onKeyDown={e => {
        if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        if (value) {
          setValue("");
          setCursor(0);
          dialog.current?.querySelector("input")?.focus();
        } else close();
      }} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div>
        <header>
          <SearchIcon width={21}/>
          <input role="combobox" aria-expanded aria-autocomplete="list" aria-controls="studio-results"
            aria-label={t("搜索网站和后台功能", "Search sites and tools")} autoComplete="off" spellCheck={false}
            aria-activedescendant={active >= 0 ? "result-" + active : undefined} maxLength={240}
            value={value} placeholder={t("搜索网站或前往后台功能…", "Find sites and tools…")}
            onChange={e => { setCursor(0); setValue(e.target.value); }}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing || !results.length) return;
              if (e.key === "Enter") { e.preventDefault(); select(results[active]); }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setCursor((active + (e.key === "ArrowUp" ? -1 : 1) + results.length) % results.length);
              }
            }} />
          {value && <button type="button" aria-label={t("清空搜索", "Clear search")} onClick={() => {
            setCursor(0); setValue(""); dialog.current?.querySelector("input")?.focus();
          }}><ControlIcon name="close" size={16} /></button>}
          <button type="button" aria-label={t("关闭", "Close")} onClick={close}>{t("关闭", "Close")}</button>
        </header>
        <div id="studio-results" role="listbox" aria-label={t("查找结果", "Results")} className={css.list}>
          {results.map((row,i) => <button type="button" role="option" id={"result-"+i} key={row.href}
            onPointerMove={e => { if (e.pointerType === "mouse" && (e.movementX || e.movementY)) setCursor(i); }}
            tabIndex={-1} aria-selected={active === i} onClick={() => select(row)}>
            <SiteIcon name={row.icon} width={18}/><strong>{row.title}</strong><span>{row.hint}</span>
          </button>)}
        </div>
        {term && !results.length && <p role="status">{!ready ? t("查找中…","Searching…") :
          found.failed ? t("暂时无法查找网站，请重试。","Search failed. Try again.") : t("没有匹配项，试试站名或域名。","Try a site name or domain.")}</p>}
        <footer>
          <span><ControlIcon name="up" size={15}/><ControlIcon name="down" size={15}/>{t("选择", "Select")}</span>
          <span><ControlIcon name="enter" size={15}/>{t("打开", "Open")}</span>
          <span>Esc　{value ? t("清空", "Clear") : t("关闭","Close")}</span>
        </footer>
      </div>
    </dialog>
  );
}
