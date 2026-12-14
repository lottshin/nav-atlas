"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { changeOrderAction, loadOrderAction } from "@/app/admin/actions";
import type { AdminLocale } from "@/lib/admin-locale";
import type { OrderScope, OrderSheet, OrderRow } from "@/lib/directory-order";
import { ConfirmDialog } from "./confirm-dialog";
import { ControlIcon } from "./control-icon";
import css from "./order-control.module.css";

type Props = {
  locale: AdminLocale;
  scope: OrderScope;
  anchor?: string;
  title?: string;
  onNotice: (message: string, undo?: () => Promise<void>) => void;
};
type Move = { from: number; to: number };

function moved(rows: OrderRow[], from: number, to: number) {
  const next = [...rows];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function OrderControl({ locale, scope, anchor, title, onNotice }: Props) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const [sheet, setSheet] = useState<OrderSheet>();
  const [loading, setLoading] = useState(false);
  const caption = scope.kind === "categories" ? t("分类排序", "Reorder categories")
    : scope.kind === "featured" ? t("精选排序", "Reorder featured") : t("站点排序", "Reorder sites");

  async function open() {
    setLoading(true);
    onNotice("");
    try {
      setSheet(await loadOrderAction(scope));
    } catch {
      onNotice(t("未能载入顺序，请刷新重试。", "Could not load the order. Refresh and retry."));
    } finally { setLoading(false); }
  }

  return <>
    <button type="button" className={css.trigger} disabled={loading} onClick={open} aria-haspopup="dialog">
      <svg width="17" height="17" fill="none" viewBox="0 0 20 20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" aria-hidden="true">
        <path d="M5 17V3L2 6M5 3l3 3m7-3v14l3-3m-3 3-3-3" />
      </svg>
      {loading ? t("读取中…", "Loading…") : caption}
    </button>
    {sheet && <OrderDialog key={sheet.revision} locale={locale} title={title || caption} scope={scope} sheet={sheet}
      anchor={anchor} onNotice={onNotice} close={() => setSheet(undefined)} />}
  </>;
}

function OrderDialog({ locale, scope, title, anchor, sheet, close, onNotice }: Props & {
  sheet: OrderSheet; close: () => void;
}) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [rows, setRows] = useState(sheet.rows);
  const [past, setPast] = useState<Move[]>([]);
  const [future, setFuture] = useState<Move[]>([]);
  const [active, setActive] = useState(anchor);
  const [pending, setPending] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const drag = useRef<{ id: number; from: number; to: number; start: number; scroll: number; y: number; frame: number } | null>(null);
  const changed = rows.some((r, i) => r.id !== sheet.rows[i].id);

  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    const index = Math.max(0, sheet.rows.findIndex(r => r.id === anchor));
    const handle = list.current?.children[index]?.querySelector("button");
    handle?.focus({ preventScroll: true });
    handle?.scrollIntoView({ block: "nearest" });
    return () => {
      if (drag.current) cancelAnimationFrame(drag.current.frame);
      node.close();
    };
  }, [anchor, sheet]);

  useEffect(() => {
    if (!changed || pending) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed, pending]);

  function move(from: number, to: number, mode: "move" | "undo" | "redo" = "move") {
    if (pending || drag.current || from === to || !rows[to] || !rows[from]) return;
    const item = rows[from];
    setRows(moved(rows, from, to));
    setActive(item.id);
    setAnnouncement(item.label + t("，已移至第 ", ", moved to position ") + (to + 1) + t(" 位", ""));
    setError("");
    if (mode === "undo") {
      setPast(past.slice(0, -1));
      setFuture([...future, { from: to, to: from }]);
    } else {
      setPast([...past, { from, to }]);
      setFuture(mode === "redo" ? future.slice(0, -1) : []);
    }
    requestAnimationFrame(() => {
      const handle = list.current?.children[to]?.querySelector("button");
      handle?.focus({ preventScroll: true });
      handle?.scrollIntoView({ block: "nearest" });
    });
  }

  function history(redo: boolean) {
    const step = (redo ? future : past).at(-1);
    if (step) move(redo ? step.from : step.to, redo ? step.to : step.from, redo ? "redo" : "undo");
  }

  function startDrag(e: PointerEvent<HTMLButtonElement>, from: number) {
    const box = list.current;
    if (!box || pending || drag.current || !e.isPrimary || e.button !== 0) return;
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const row = box.children[from] as HTMLElement;
    const height = row.offsetHeight;
    const d = { id: e.pointerId, from, to: from, start: e.clientY, scroll: box.scrollTop, y: e.clientY, frame: 0 };
    drag.current = d;
    setActive(rows[from].id);
    row.dataset.lifted = "true";
    function paint() {
      if (!box || drag.current !== d) return;
      const bounds = box.getBoundingClientRect();
      const edge = Math.min(48, bounds.height / 4);
      const speed = Math.min(0, d.y - bounds.top - edge) + Math.max(0, d.y - bounds.bottom + edge);
      if (Math.abs(d.y - d.start) > 4) box.scrollTop += Math.max(-16, Math.min(16, speed * .3));
      const dy = d.y - d.start + box.scrollTop - d.scroll;
      row.style.transform = "translateY(" + dy + "px)";
      const next = Math.min(rows.length - 1, Math.max(0, from + Math.round(dy / height)));
      if (next !== d.to) {
        for (let i = Math.min(from, next, d.to); i <= Math.max(from, next, d.to); i++) {
          if (i === from) continue;
          const shift = i > from && i <= next ? -height : i < from && i >= next ? height : 0;
          (box.children[i] as HTMLElement).style.transform = "translateY(" + shift + "px)";
        }
        d.to = next;
      }
      d.frame = requestAnimationFrame(paint);
    }
    d.frame = requestAnimationFrame(paint);
  }

  function endDrag(commit: boolean, pointer?: number, finalY?: number) {
    const d = drag.current;
    if (!d || (pointer !== undefined && pointer !== d.id)) return;
    cancelAnimationFrame(d.frame);
    drag.current = null;
    const box = list.current!;
    for (let i = Math.min(d.from, d.to); i <= Math.max(d.from, d.to); i++) {
      const node = box.children[i] as HTMLElement;
      delete node.dataset.lifted;
      node.style.transform = "";
      node.getAnimations().forEach(a => a.cancel());
    }
    if (commit) {
      const dy = (finalY ?? d.y) - d.start + box.scrollTop - d.scroll;
      move(d.from, Math.max(0, Math.min(rows.length - 1, d.from + Math.round(dy / (box.children[d.from] as HTMLElement).offsetHeight))));
    }
  }

  function requestClose() {
    if (pending || discard) return;
    if (drag.current) return endDrag(false);
    if (changed) setDiscard(true);
    else close();
  }

  async function save() {
    if (!changed || pending || conflict || drag.current) return;
    setPending(true);
    setError("");
    const failure = t("保存失败，请重试。", "Could not save. Try again.");
    try {
      const result = await changeOrderAction({ scope, revision: sheet.revision, ids: rows.map(r => r.id) });
      if (!result.ok) {
        setConflict(result.conflict);
        setError(result.conflict ? t("列表已变化，请关闭后重新排序。", "The list changed. Close and reopen to reorder.") : failure);
        return;
      }
      close();
      onNotice(t("顺序已保存", "Order saved"), async () => {
        const restored = await changeOrderAction(result.undo);
        if (!restored.ok) throw new Error("Undo failed");
      });
    } catch { setError(failure); }
    finally { setPending(false); }
  }

  return <>
    <dialog ref={dialog} className={css.sheet} aria-labelledby="order-title" aria-describedby="order-tip"
      onCancel={e => { e.preventDefault(); requestClose(); }}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing || e.defaultPrevented) return;
        e.stopPropagation();
        if (e.key === "Escape") { e.preventDefault(); if (!e.repeat) requestClose(); }
        if (!e.metaKey && !e.ctrlKey) return;
        if (e.key.toLowerCase() === "z") { e.preventDefault(); history(e.shiftKey); }
        if (e.key.toLowerCase() === "s") { e.preventDefault(); void save(); }
      }}>
      <header>
        <h2 id="order-title"><span>{title}</span><small>{rows.length}</small></h2>
        <button type="button" aria-label={t("关闭", "Close")} onClick={requestClose} disabled={pending}><ControlIcon name="close" size={21}/></button>
      </header>
      <div className={css.bar}>
        <p id="order-tip">{t("拖动左侧手柄，或用 ↑ ↓ 调整位置", "Drag a handle or use ↑ ↓")}</p>
        <button type="button" aria-label={t("撤销", "Undo")} title={t("撤销", "Undo")} disabled={pending || !past.length} onClick={() => history(false)}>
          <ControlIcon name="undo" />
        </button>
        <button type="button" aria-label={t("重做", "Redo")} title={t("重做", "Redo")} disabled={pending || !future.length} onClick={() => history(true)}>
          <ControlIcon name="redo" />
        </button>
      </div>
      <ol className={css.list} ref={list}>
        {rows.map((r, i) => <li key={r.id} data-current={active === r.id}>
          <button type="button" className={css.handle} aria-label={t("移动 ", "Move ") + r.label + " · " + (i + 1) + "/" + rows.length}
            title={t("拖动排序，Home 置顶，End 置底", "Drag to reorder, Home for first, End for last")}
            disabled={pending} onFocus={() => setActive(r.id)}
            onPointerDown={e => startDrag(e, i)}
            onPointerMove={e => { if (drag.current?.id === e.pointerId) drag.current.y = e.clientY; }}
            onPointerUp={e => endDrag(true, e.pointerId, e.clientY)}
            onPointerCancel={e => endDrag(false, e.pointerId)}
            onLostPointerCapture={e => endDrag(false, e.pointerId)}
            onKeyDown={e => {
              const pos = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: rows.length - 1 };
              if (Object.hasOwn(pos, e.key)) {
                e.preventDefault();
                move(i, pos[e.key as keyof typeof pos]);
              }
            }}>
            <svg width="16" height="20" viewBox="0 0 16 20" fill="currentColor" aria-hidden="true">
              {[4,10,16].map(y => <g key={y}><circle cx="5" cy={y} r="1.55"/><circle cx="11" cy={y} r="1.55"/></g>)}
            </svg>
          </button>
          <span className={css.number}>{String(i + 1).padStart(2, "0")}</span>
          <div className={css.label}><strong>{r.label}</strong><span>{r.detail}</span></div>
          {r.featured && <span className={css.star} aria-label={t("精选", "Featured")}>✳</span>}
          <button type="button" disabled={pending || i === 0} onClick={() => move(i, i - 1)}
            aria-label={t("上移 ", "Move up ") + r.label}><ControlIcon name="up" size={16}/></button>
          <button type="button" disabled={pending || i === rows.length - 1} onClick={() => move(i, i + 1)}
            aria-label={t("下移 ", "Move down ") + r.label}><ControlIcon name="down" size={16}/></button>
        </li>)}
      </ol>
      <span className={css.sr} aria-live="polite">{announcement}</span>
      {error && <p className={css.error} role="alert">{error}</p>}
      <footer>
        <span>{changed ? t("有未保存的调整", "Unsaved changes") : t("保存后前台生效", "Visible after saving")}</span>
        <button type="button" disabled={pending} onClick={requestClose}>{t("取消", "Cancel")}</button>
        <button type="button" className={css.save} disabled={!changed || pending || conflict} onClick={save}>
          {pending ? t("保存中…", "Saving…") : t("保存顺序", "Save order")}
        </button>
      </footer>
    </dialog>
    {discard && <ConfirmDialog destructive title={t("放弃排序？", "Discard changes?")}
      description={t("本次移动不会保存。", "Your moves will not be saved.")}
      confirmLabel={t("放弃", "Discard")} cancelLabel={t("继续调整", "Keep editing")} onConfirm={close} onCancel={() => setDiscard(false)}/>}
  </>;
}
