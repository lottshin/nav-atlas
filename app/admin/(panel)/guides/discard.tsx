"use client";

import { useTransition, useState } from "react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { keepRecovery } from "@/components/admin/guide-recovery";
import { removeDraft } from "./actions";
import c from "@/components/admin/operations.module.css";
import css from "./list.module.css";

type Props = { loginId: string; id: string; title: string; updatedAt: string; en: boolean };

export function Discard({ loginId, id, title, updatedAt, en }: Props) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const caption = en ? "Delete draft" : "删除草稿";
  function confirmDelete() {
    if (pending) return;
    setFailed(false);
    start(async () => {
      if (!await removeDraft(id, updatedAt).catch(() => false)) {
        setFailed(true);
        return;
      }
      keepRecovery(loginId, id);
      setConfirming(false);
    });
  }
  return <>
    <button type="button" className={c.textButton} disabled={pending} aria-haspopup="dialog"
      onClick={() => { setFailed(false); setConfirming(true); }}>{caption}</button>
    {confirming && <ConfirmDialog
      title={en ? "Delete this draft?" : "删除这篇草稿？"}
      description={en ? `“${title}” and its notes will be deleted permanently. Sites in the directory will be kept.`
        : `「${title}」及其推荐理由将被永久删除。已收录的网站会保留。`}
      busy={pending} destructive confirmLabel={pending ? (en ? "Deleting…" : "删除中…") : caption}
      cancelLabel={en ? "Keep draft" : "保留草稿"} onConfirm={confirmDelete} onCancel={() => setConfirming(false)}>
      {failed && <p role="alert" className={css.error}>{en ? "Could not confirm deletion. Refresh the list and try again." : "无法确认删除结果，请刷新专题列表后重试。"}</p>}
    </ConfirmDialog>}
  </>;
}
