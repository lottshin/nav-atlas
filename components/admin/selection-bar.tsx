"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CheckIcon, SearchIcon } from "@/components/icons";
import type { AdminLocale } from "@/lib/admin-locale";
import { DeleteSites } from "./delete-sites";
import css from "./selection-bar.module.css";

export type BulkAction = "move" | "feature" | "unfeature" | "icons" | "metadata";

const paths = {
  move: "M12 20H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v2M12 16h10m-4-4 4 4-4 4",
  feature: "m12 2 3.05 6.36 7 .98-5.08 4.86 1.24 6.92L12 17.8l-6.21 3.32 1.24-6.92-5.08-4.86 7-.98Z",
  refresh: "M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 14-3l3 4M3 14l3 4a8.5 8.5 0 0 0 14-3",
  trash: "M3.5 6.5h17M9 6V3h6v3m-9.5.5.85 13A1.6 1.6 0 0 0 8 21h8a1.6 1.6 0 0 0 1.65-1.5l.85-13M10 10.5V17m4-6.5V17",
  clear: "M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5",
  up: "m5 15 7-7 7 7"
};

function Icon({ name, filled }: { name: keyof typeof paths; filled?: boolean }) {
  const size = name === "up" ? 13 : 18;
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={name === "up" ? 2.2 : 1.7}>
    <path d={paths[name]} />
  </svg>;
}

type Props = {
  locale: AdminLocale;
  selected: { id: string; categoryId: string; featured: boolean }[];
  categories: { id: string; name: string; count: number }[];
  advanced: boolean;
  busy: boolean;
  failed: boolean;
  onRun: (operation: BulkAction, categoryId?: string) => void;
  onClear: () => void;
  onRemoved: () => void;
};

type Panel = "move" | "feature" | "refresh";

export function SelectionBar({ locale, selected, categories, advanced, busy, failed, onRun, onClear, onRemoved }: Props) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const [panel, show] = useState<Panel | null>(null);
  const [query, setQuery] = useState("");
  const bar = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const featured = selected.filter(site => site.featured).length;
  const mixed = featured > 0 && featured < selected.length;
  const current = selected.every(site => site.categoryId === selected[0].categoryId) ? selected[0].categoryId : null;
  const matches = categories.filter(c => c.name.toLowerCase().includes(query.trim().toLowerCase()));

  useLayoutEffect(() => {
    if (!panel) return;
    menu.current?.querySelector<HTMLElement>("input, button:enabled")?.focus({ preventScroll: true });
  }, [panel]);

  useEffect(() => {
    if (!panel) return;
    function dismiss(e: Event) {
      if (!bar.current?.contains(e.target as Node)) show(null);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [panel]);

  function run(action: BulkAction, category?: string) {
    show(null);
    onRun(action, category);
  }

  function control(name: Panel, label: string, content: ReactNode, direct?: BulkAction) {
    const open = panel === name;
    return <>
      <button type="button" disabled={busy} aria-label={label} title={label}
        aria-expanded={!direct ? open : undefined} aria-controls={open ? panelId : undefined}
        onClick={() => { setQuery(""); if (direct) run(direct); else show(open ? null : name); }}>
        <Icon name={name} filled={name === "feature" && direct === "unfeature"} />
        <span>{label}</span>
        <span className={css.compact}>
          {name === "move" ? t("移动", "Move") : name === "refresh" ? t(advanced ? "更新" : "图标", advanced ? "Refresh" : "Icons")
            : direct === "unfeature" ? t("取消精选", "Unstar") : t("精选", "Feature")}
        </span>
        {!direct && <Icon name="up" />}
      </button>
      {open && <div className={css.panel} ref={menu} id={panelId} role="group" data-kind={name} aria-label={label}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
          e.preventDefault();
          const list = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("input,button:enabled"));
          const i = list.indexOf(e.target as HTMLElement);
          list[(i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
        }}>
        {content}
      </div>}
    </>;
  }

  return <div ref={bar} className={css.dock} data-selection-bar="" role="region" aria-label={t("批量管理", "Bulk actions")}
    onClickCapture={e => {
      if (panel && (e.target as Element).closest("button[data-danger]")) show(null);
    }}
    onKeyDown={e => {
      if (e.key !== "Escape" || e.nativeEvent.isComposing || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      if (busy || e.repeat) return;
      if (panel) {
        bar.current?.querySelector<HTMLElement>("button[aria-expanded=true]")?.focus({ preventScroll: true });
        show(null);
      } else onClear();
    }}>
    {failed && <span role="alert">{t("未确认操作结果，请刷新列表后重试。", "Could not confirm changes. Refresh before trying again.")}</span>}
    <div className={css.strip} aria-busy={busy}>
      <strong aria-live="polite" lang={locale}>
        <span>{busy ? t("处理中…", "Working…") : t("已选", "selected")}</span>
        <b>{selected.length}</b>
      </strong>
      <i />
      {control("move", t("移动到", "Move"), <>
        <strong>{t("移动到分类", "Move to category")}</strong>
        {categories.length > 7 && <label>
          <SearchIcon width={17} height={17} />
          <input placeholder={t("搜索分类", "Find category")} aria-label={t("搜索分类", "Find category")}
            value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              const available = matches.filter(item => item.id !== current);
              if (available.length === 1) run("move", available[0].id);
            }} />
        </label>}
        <div className={css.list}>
          {matches.map(item => <button key={item.id} type="button" disabled={current === item.id} onClick={() => run("move", item.id)}>
            <span>{item.name}</span>
            {current === item.id ? <CheckIcon width={16} height={16} /> : <small>{item.count}</small>}
          </button>)}
          {!matches.length && <p role="status">{t("没有匹配的分类", "No matching categories")}</p>}
        </div>
      </>)}
      {control("feature", mixed ? t("精选", "Featured") : featured ? t("取消精选", "Unfeature") : t("设为精选", "Feature"), <>
        <button type="button" onClick={() => run("feature")}>{t("全部设为精选", "Feature all")}</button>
        <button type="button" onClick={() => run("unfeature")}>{t("全部取消精选", "Unfeature all")}</button>
      </>, mixed ? undefined : featured ? "unfeature" : "feature")}
      {control("refresh", advanced ? t("更新", "Refresh") : t("更新图标", "Refresh icons"), <>
        <button type="button" onClick={() => run("icons")}>{t("更新图标", "Refresh icons")}</button>
        <button type="button" onClick={() => run("metadata")}>{t("更新网页信息", "Refresh metadata")}</button>
      </>, advanced ? undefined : "icons")}
      <i />
      <DeleteSites key={JSON.stringify(selected.map(site => site.id))} ids={selected.map(site => site.id)} locale={locale} disabled={busy} onRemoved={onRemoved}>
        <Icon name="trash" /><span>{t("删除", "Delete")}</span>
      </DeleteSites>
      <button type="button" className={css.clear} disabled={busy} onClick={onClear}
        title={t("取消选择", "Clear selection")} aria-label={t("取消选择", "Clear selection")}><Icon name="clear" /></button>
    </div>
  </div>;
}
