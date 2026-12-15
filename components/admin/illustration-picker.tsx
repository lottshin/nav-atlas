"use client";

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { AtlasArt } from "@/components/directory/AtlasArt";
import { CheckIcon, GridIcon, SearchIcon } from "@/components/icons";
import { illustrationLabels, isIllustrationId, type IllustrationId } from "@/lib/illustrations";
import { findPrints, prints, relatedPrints, shelves } from "./illustration-catalog";
import css from "./illustration-picker.module.css";

type Props = {
  value: string;
  automatic: IllustrationId;
  onChange: (value: string) => void;
  english: boolean;
  suggestions?: 4 | 8;
};

function Print({ id, live }: { id: IllustrationId; live?: boolean }) {
  return <AtlasArt url="" title="" category="" illustration={id} motion={live} />;
}

function CloseIcon() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round">
    <path d="m4 4 12 12M4 16 16 4" />
  </svg>;
}

const subjects = [{ names: ["全部", "All"], ids: prints }, ...shelves];

function moveFocus(e: KeyboardEvent<HTMLDivElement>) {
  if (!["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(":scope > button"));
  const index = buttons.indexOf(e.target as HTMLButtonElement);
  if (index < 0) return;
  const columns = getComputedStyle(e.currentTarget).gridTemplateColumns.split(" ").length;
  const dest: Record<string, number> = {
    ArrowLeft: index - 1, ArrowRight: index + 1, ArrowDown: index + columns,
    ArrowUp: index - columns, Home: 0, End: buttons.length - 1
  };
  e.preventDefault();
  buttons[dest[e.key]]?.focus();
}

function Library({ value, automatic, onChange, english, close }: Props & { close: () => void }) {
  const t = (zh: string, en: string) => english ? en : zh;
  const lang = english ? 1 : 0;
  const titleId = useId();
  const subjectsId = useId();
  const subjectToggle = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const outside = useRef(false);
  const [choice, choose] = useState(isIllustrationId(value) ? value : null);
  const [shelf, setShelf] = useState(-1);
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const searching = !!query.trim();
  const matches = searching ? findPrints(query) : shelves[shelf]?.ids ?? prints;
  const selected = choice ?? automatic;
  const tabStop = matches.includes(selected) ? selected : matches[0];
  const apply = (id: IllustrationId | null) => { onChange(id ?? ""); close(); };

  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    if (window.matchMedia("(pointer: fine)").matches) search.current?.focus({ preventScroll: true });
    else node.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    if (value) gallery.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" });
    return () => node.close();
  }, [value]);

  function browse(index: number) {
    setExpanded(false);
    setQuery("");
    setShelf(index);
    gallery.current?.scrollTo(0, 0);
  }

  return (
    <dialog ref={dialog} className={css.library} aria-labelledby={titleId}
      onCancel={e => { e.stopPropagation(); e.preventDefault(); close(); }}
      onPointerDown={e => { outside.current = e.target === e.currentTarget; }}
      onClick={e => {
        e.stopPropagation();
        if (outside.current && e.target === e.currentTarget) close();
        outside.current = false;
      }}
      onKeyDown={e => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Escape") {
          e.preventDefault();
          if (e.repeat) return;
          if (expanded) { setExpanded(false); subjectToggle.current?.focus(); }
          else if (query) { browse(-1); search.current?.focus(); }
          else close();
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") e.preventDefault();
        if (e.key === "/" && e.target !== search.current) { e.preventDefault(); search.current?.focus(); }
      }}>
      <div className={css.content}>
        <header className={css.heading}>
          <h2 id={titleId} tabIndex={-1}>{t("插画库", "Illustrations")}<span>{prints.length}</span></h2>
          <div className={css.search}>
            <SearchIcon width={18} height={18} />
            <input ref={search} type="search" value={query} autoComplete="off" spellCheck={false}
              placeholder={t("搜索插画，如「播客」", "Search art, e.g. podcast")}
              aria-label={t("查找插画", "Search illustrations")}
              onFocus={() => setExpanded(false)}
              onChange={e => { setQuery(e.target.value); setShelf(-1); gallery.current?.scrollTo(0, 0); }}
              onKeyDown={e => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Enter" || e.key === "ArrowDown") {
                  e.preventDefault();
                  if (e.key === "Enter" && matches.length === 1) choose(matches[0]);
                  gallery.current?.querySelector("button")?.focus();
                }
              }} />
            {query && <button type="button" aria-label={t("清除搜索", "Clear search")} onClick={() => {
              browse(-1); search.current?.focus();
            }}><CloseIcon /></button>}
          </div>
          <button type="button" aria-label={t("关闭插画库", "Close library")} className={css.close} onClick={close}><CloseIcon /></button>
        </header>
        <div className={css.catalog} data-expanded={expanded}>
          <button type="button" className={css.subjectToggle} ref={subjectToggle}
            aria-expanded={expanded} aria-controls={subjectsId} onClick={() => setExpanded(!expanded)}>
            <span aria-live="polite">
              {searching ? t("搜索结果", "Results") : subjects[shelf + 1].names[lang]}
              <small>{matches.length}</small>
            </span>
            <span>
              {expanded ? t("收起题材", "Collapse") : t(`${shelves.length} 个题材`, `${shelves.length} subjects`)}
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M3 6l5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
          <div className={css.shelves} id={subjectsId} role="group" aria-label={t("插画题材", "Subjects")}
            onKeyDown={moveFocus}>
            {subjects.map(({ names, ids }, i) => (
              <button type="button" key={names[1]} aria-pressed={!searching && i - 1 === shelf}
                tabIndex={i - 1 === shelf ? 0 : -1}
                onClick={e => {
                  browse(i - 1);
                  if (expanded) subjectToggle.current?.focus({ preventScroll: true });
                  else e.currentTarget.scrollIntoView({ block: "nearest" });
                }}>
                {names[lang]}<span>{ids.length}</span>
              </button>
            ))}
          </div>
          <div ref={gallery} className={css.gallery} role="group" aria-label={t("可选插画", "Available illustrations")}
            onKeyDown={moveFocus}>
            {matches.map(id => (
              <button key={id} type="button" aria-pressed={selected === id} onClick={() => choose(id)}
                tabIndex={id === tabStop ? 0 : -1}
                onDoubleClick={() => apply(id)}>
                <span><Print id={id} /></span>
                {illustrationLabels[id][lang]}
                {selected === id && <i><CheckIcon width={14} height={14} /></i>}
              </button>
            ))}
            {!matches.length && <div className={css.empty} role="status">
              <span><Print id="magnifier" /></span>
              {t("没有匹配的插画", "No matching illustrations")}
              <button type="button" onClick={() => { browse(-1); search.current?.focus(); }}>{t("查看全部", "Show all")}</button>
            </div>}
          </div>
        </div>
        <footer className={css.actions}>
          <span className={css.proof}><Print id={selected} live /></span>
          <div className={css.choice} aria-live="polite">
            <strong>{illustrationLabels[selected][lang]}</strong>
            <button type="button" aria-pressed={!choice} onClick={() => {
              choose(null);
              browse(-1);
              requestAnimationFrame(() => gallery.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" }));
            }}>{choice ? t("恢复自动匹配", "Use automatic") : t("自动匹配", "Automatic")}</button>
          </div>
          <button type="button" className={css.cancel} onClick={close}>{t("取消", "Cancel")}</button>
          <button type="button" className={css.apply} onClick={() => apply(choice)}>{t("使用插画", "Apply")}</button>
        </footer>
      </div>
    </dialog>
  );
}

export function IllustrationPicker(props: Props) {
  const { value, automatic, english, onChange } = props;
  const [open, setOpen] = useState(false);
  const active = isIllustrationId(value) ? value : null;
  const quick = relatedPrints(automatic, props.suggestions);
  if (active && !quick.includes(active)) quick[quick.length - 1] = active;

  return (
    <div className={css.picker} role="group" aria-label={english ? "Cover suggestions" : "推荐插画"}>
      <div className={css.bar}>
        <button type="button" aria-pressed={!active} onClick={() => onChange("")}>
          {!active && <CheckIcon width={16} height={16} />}
          {english ? "Automatic" : "自动匹配"}
        </button>
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <GridIcon width={16} height={16} />
          {english ? "Illustrations" : "插画库"}<span>{prints.length}</span>
        </button>
      </div>
      <div className={css.quick}>
        {quick.map(id => <button key={id} type="button" aria-pressed={(active ?? automatic) === id}
          onClick={() => onChange(id)}>
          <span><Print id={id} /></span>{illustrationLabels[id][english ? 1 : 0]}
        </button>)}
      </div>
      {open && <Library {...props} close={() => setOpen(false)} />}
    </div>
  );
}
