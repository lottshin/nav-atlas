"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";

import {
  ArrowUpRightIcon,
  CompassIcon,
  GridIcon,
  LayersIcon,
  MoonIcon,
  NoteIcon,
  SearchIcon,
  SparkIcon,
  SunIcon
} from "@/components/icons";
import type { CommandItemRecord } from "@/lib/types";
import { trackVisit } from "./public-traffic";
import { toSafeHttpUrl } from "@/lib/url-safety";

type CommandPaletteProps = {
  open: boolean;
  english: boolean;
  items: CommandItemRecord[];
  theme: "light" | "dark";
  onClose: () => void;
  onToggleTheme: () => void;
};

function iconForItem(item: CommandItemRecord, theme: "light" | "dark") {
  if (item.kind === "category") return <GridIcon className="palette-icon" />;
  if (item.kind === "tag") return <SparkIcon className="palette-icon" />;
  if (item.kind === "collection") return <LayersIcon className="palette-icon" />;
  if (item.kind === "view") return <NoteIcon className="palette-icon" />;
  if (item.kind === "link") return <CompassIcon className="palette-icon" />;
  return theme === "light" ? <MoonIcon className="palette-icon" /> : <SunIcon className="palette-icon" />;
}

function isNavigationItem(item: CommandItemRecord) {
  return item.kind === "category" || item.kind === "tag" || item.kind === "collection" || item.kind === "view";
}

export function CommandPalette({ open, items, theme, english, onClose, onToggleTheme }: CommandPaletteProps) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [composing, setComposing] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [matches, setMatches] = useState<{ query: string; rows: CommandItemRecord[] }>();
  const key = new URLSearchParams({ mode: "commands", q: query.trim(), lang: english ? "en" : "zh" }).toString();
  useEffect(() => {
    if (!open || composing) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const result = await fetch("/api/directory?" + key, { signal: controller.signal });
        if (!result.ok) throw new Error();
        const rows = await result.json();
        if (!controller.signal.aborted) setMatches({ query: key, rows });
      } catch {
        if (!controller.signal.aborted) setMatches({ query: key, rows: [] });
      }
    }, 90);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, key, composing]);

  const filteredItems = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    const themeAction: CommandItemRecord = {
      id: "action-theme",
      label: theme === "light"
        ? (english ? "Switch to dark mode" : "切换到深色主题")
        : (english ? "Switch to light mode" : "切换到浅色主题"),
      hint: english ? "Appearance" : "外观",
      kind: "action",
      action: "theme"
    };
    const merged = [themeAction, ...items.filter(item => item.kind !== "action")];

    const navigation = merged.filter(item =>
      !keyword || `${item.label} ${item.hint} ${item.kind}`.toLowerCase().includes(keyword)
    );
    return matches?.query === key ? [...navigation, ...matches.rows] : navigation;
  }, [english, items, query, theme, matches, key]);

  function activate(item: CommandItemRecord) {
    if (item.action === "theme") {
      onToggleTheme();
    } else if (isNavigationItem(item) && item.href) {
      router.push(item.href);
    } else if (item.kind === "link" && item.href) {
      const safeUrl = toSafeHttpUrl(item.href);
      if (safeUrl) {
        trackVisit(item.id.replace(/^link-/, ""), "palette");
        window.open(safeUrl, "_blank", "noopener,noreferrer");
      }
    }
    onClose();
  }

  useLayoutEffect(() => {
    if (!open || !dialog.current) return;
    const node = dialog.current;
    const trigger = document.activeElement;
    setQuery("");
    setComposing(false);
    setSelectedIndex(0);
    node.showModal();
    return () => {
      node.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (composing || event.nativeEvent.isComposing || event.keyCode === 229) return;
    const buttons = event.currentTarget.querySelectorAll("button");
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      onClose();
    } else if (event.key === "Tab") {
      // Keep the input and all matching commands in one predictable tab cycle.
      const cycle = [input.current, ...buttons];
      const current = cycle.findIndex(item => item === document.activeElement);
      event.preventDefault();
      cycle[(current + (event.shiftKey ? -1 : 1) + cycle.length) % cycle.length]?.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const index = Math.max(0, Math.min(buttons.length - 1, selectedIndex + (event.key === "ArrowDown" ? 1 : -1)));
      if (event.target === input.current) setSelectedIndex(index);
      else buttons[index]?.focus();
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (event.target instanceof HTMLButtonElement) event.target.click();
      else if (event.target === input.current && filteredItems[selectedIndex]) activate(filteredItems[selectedIndex]);
    }
  }

  useEffect(() => {
    if (open) dialog.current?.querySelector(".palette-item.is-selected")?.scrollIntoView({ block: "nearest" });
  }, [open, selectedIndex]);

  if (!open) {
    return null;
  }

  return (
    <dialog ref={dialog} className="palette-overlay" aria-label={english ? "Command palette" : "命令面板"}
      onKeyDown={handleKeyDown} onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="palette-card">
        <div className="palette-header">
          <SearchIcon className="palette-search-icon" />
          <input
            ref={input} maxLength={512}
            value={query}
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={() => setComposing(false)}
            onChange={(event) => { setQuery(event.target.value); setSelectedIndex(0); }}
            className="palette-input"
            aria-label={english ? "Search commands and sites" : "搜索命令和站点"}
            placeholder={english ? "Search sites, categories, tags, collections…" : "搜索站点、分类、标签、集合…"}
          />
          <kbd className="palette-kbd">Esc</kbd>
        </div>
        <div className="palette-list">
          {filteredItems.length === 0 ? (
            <div className="palette-empty" role="status">
              <SparkIcon className="palette-icon" />
              <span>{matches?.query !== key ? (english ? "Searching…" : "正在查找…") : english ? "No sites or commands found." : "没有找到相关站点或命令"}</span>
            </div>
          ) : null}
          {filteredItems.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={`palette-item ${index === selectedIndex ? "is-selected" : ""}`}
              onFocus={() => setSelectedIndex(index)}
              onMouseMove={event => {
                if (!event.movementX && !event.movementY) return;
                if (document.activeElement === input.current) setSelectedIndex(index);
                else event.currentTarget.focus({ preventScroll: true });
              }}
              onClick={() => activate(item)}
            >
              {iconForItem(item, theme)}
              <span>{item.label}</span>
              <span className="palette-item-hint">{item.hint}</span>
              {item.kind === "link" ? <ArrowUpRightIcon className="palette-item-arrow" /> : null}
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
