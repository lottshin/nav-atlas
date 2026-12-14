"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import css from "./confirm-dialog.module.css";

type Props = {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  destructive?: boolean;
  hideConfirm?: boolean;
  confirmDisabled?: boolean;
  wide?: boolean;
  children?: ReactNode;
};

// Mount only while a decision is pending. The native top layer keeps the
// editor inert, but preserves its field values, selection and scroll position.
export function ConfirmDialog({
  title, description, confirmLabel, cancelLabel, onConfirm, onCancel, busy,
  destructive = false, hideConfirm, confirmDisabled, wide, children
}: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const outside = useRef(false);

  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    cancel.current?.focus({ preventScroll: true });
    return () => node.close();
  }, []);

  return (
    <dialog ref={dialog} className={css.panel} data-wide={wide} role="alertdialog" aria-modal="true"
      aria-labelledby={id} aria-describedby={id + "-body"} aria-busy={!!busy}
      onCancel={event => { event.stopPropagation(); event.preventDefault(); if (!busy) onCancel(); }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          if (!event.repeat && !busy) onCancel();
        }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") event.preventDefault();
      }}
      onPointerDown={event => { outside.current = event.target === event.currentTarget; }}
      onClick={event => {
        event.stopPropagation();
        if (!busy && outside.current && event.target === event.currentTarget) onCancel();
        outside.current = false;
      }}>
      <div className={css.content}>
        <h2 id={id}>{title}</h2>
        <div id={id + "-body"} className={css.explanation}>{description}</div>
        {children}
        <div className={css.actions} data-destructive={destructive}>
          <button type="button" className={css.cancel} ref={cancel} onClick={onCancel} disabled={busy}>{cancelLabel}</button>
          {!hideConfirm && <button type="button" className={css.accept} disabled={busy || confirmDisabled}
            onClick={onConfirm}>{confirmLabel}</button>}
        </div>
      </div>
    </dialog>
  );
}
