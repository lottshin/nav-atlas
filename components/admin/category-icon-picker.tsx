"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { SiteIcon } from "@/components/icons";
import { CATEGORY_ICON_OPTIONS, type CategoryIconName } from "@/lib/category-icons";
import { iconGroups, iconLabels, searchIcons } from "./category-icon-catalog";
import { ControlIcon } from "./control-icon";
import css from "./category-icon-picker.module.css";

type Props = {
  selected: CategoryIconName;
  suggested: CategoryIconName;
  en: boolean;
  onSelect: (id: CategoryIconName | null) => void;
  close: () => void;
};

export function CategoryIconPicker({ selected, suggested, en, onSelect, close }: Props) {
  const lang = en ? 1 : 0;
  const [group, setGroup] = useState(() => iconGroups.findIndex(g => g.ids.includes(selected)));
  const [query, setQuery] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const filter = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const searching = !!query.trim();
  const icons = searching ? searchIcons(query) : iconGroups[group].ids;
  const stop = icons.includes(selected) ? selected : icons[0];
  useLayoutEffect(() => {
    const node = modal.current!;
    node.showModal();
    if (window.matchMedia("(pointer: fine)").matches) filter.current?.focus();
    else node.querySelector("h2")?.focus();
    return () => node.close();
  }, []);

  function clear() {
    setQuery("");
    filter.current?.focus();
  }

  return <dialog className={css.dialog} ref={modal} aria-labelledby="icon-picker-heading"
    onClick={e => { if (e.target === e.currentTarget) close(); }}
    onCancel={e => { e.preventDefault(); close(); }}
    onKeyDown={e => {
      e.stopPropagation();
      if (e.nativeEvent.isComposing || e.key !== "Escape") return;
      e.preventDefault();
      if (!e.repeat) { if (query) clear(); else close(); }
    }}>
    <div className={css.body}>
      <div className={css.top}>
        <h2 tabIndex={-1} id="icon-picker-heading">{en ? "Category icons" : "分类图标"} <small>{CATEGORY_ICON_OPTIONS.length}</small></h2>
        <button type="button" aria-label={en ? "Close icons" : "关闭图标库"} onClick={close}><ControlIcon name="close" size={20}/></button>
      </div>
      <div className={css.search}>
        <ControlIcon name="search" />
        <input ref={filter} type="search" autoComplete="off" placeholder={en ? "Try games, PPT, research…" : "搜索用途或图标，如「游戏」「PPT」"}
          aria-label={en ? "Search icons" : "搜索图标"} value={query}
          onChange={e => { setQuery(e.target.value); grid.current?.scrollTo(0, 0); }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "Enter") {
              e.preventDefault();
              if (e.key === "Enter" && icons.length === 1) onSelect(icons[0]);
              else grid.current?.querySelector("button")?.focus();
            }
          }}/>
        {query && <button type="button" onClick={clear} aria-label={en ? "Clear" : "清空搜索"}><ControlIcon name="close" /></button>}
      </div>
      <div role="group" aria-label={en ? "Topics" : "图标分组"} className={css.tabs}>
        {iconGroups.map(({ names }, i) => <button key={names[0]} type="button" aria-pressed={!searching && group === i}
          onClick={() => { setGroup(i); setQuery(""); grid.current?.scrollTo(0, 0); }}>{names[lang]}</button>)}
      </div>
      <div className={css.grid} ref={grid} role="group" aria-label={en ? "Icons" : "可选图标"}
        onKeyDown={e => {
          const buttons = Array.from(e.currentTarget.querySelectorAll("button"));
          const index = buttons.indexOf(e.target as HTMLButtonElement);
          const cols = getComputedStyle(e.currentTarget).gridTemplateColumns.split(" ").length;
          const next: Record<string, number> = { ArrowLeft:index-1, ArrowRight:index+1, ArrowUp:index-cols, ArrowDown:index+cols, Home:0, End:buttons.length-1 };
          if (index < 0 || !Object.hasOwn(next, e.key)) return;
          e.preventDefault();
          buttons[next[e.key]]?.focus();
        }}>
        {icons.map(id => <button key={id} type="button" tabIndex={stop === id ? 0 : -1}
          aria-pressed={id === selected} onClick={() => onSelect(id)}>
          <SiteIcon name={id} width={23} height={23}/>{iconLabels[id][lang]}
        </button>)}
        {!icons.length && <p role="status">{en ? "No matches. Try another keyword." : "没有匹配的图标，试试其他关键词。"}</p>}
      </div>
      <div className={css.bottom}>
        <span><SiteIcon name={selected} width={18} height={18}/>{iconLabels[selected][lang]}</span>
        <button type="button" onClick={() => onSelect(null)}>{en ? "Auto" : "自动匹配"} · {iconLabels[suggested][lang]}</button>
      </div>
    </div>
  </dialog>;
}
