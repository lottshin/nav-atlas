"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { bulkDeleteLinksAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import type { AdminLocale } from "@/lib/admin-locale";
import css from "./link-list.module.css";

type Review = Awaited<ReturnType<typeof bulkDeleteLinksAction>>;

export function DeleteSites({ ids, locale, disabled, onRemoved, children }: {
  ids: string[]; locale: AdminLocale; disabled: boolean; onRemoved: () => void; children: ReactNode;
}) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const request = useRef(0);
  const [open, setOpen] = useState(false);
  const [review, setReview] = useState<Review>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const blocked = review?.affected.some(guide => !guide.remaining);
  const stale = !!review && review.sites.length !== ids.length;
  const canDelete = !!review && !blocked && !stale;

  function close() {
    // A pending preview may still resolve after cancellation or a second attempt.
    request.current++;
    setOpen(false);
    setBusy(false);
  }

  async function submit(revision?: string) {
    if (busy || disabled || (revision && !canDelete)) return;
    const ticket = ++request.current;
    if (!revision) {
      setReview(null);
      setOpen(true);
    }
    setBusy(true);
    setMessage("");
    try {
      const form = new FormData();
      form.set("ids", JSON.stringify(ids));
      if (revision) form.set("revision", revision);
      const next = await bulkDeleteLinksAction(form);
      if (ticket !== request.current) return;
      if (!next) {
        close();
        onRemoved();
        return;
      }
      setReview(next);
      if (revision) setMessage(t("内容已更新，请重新核对。", "Details changed. Please review again."));
    } catch {
      if (ticket === request.current) {
        setReview(null);
        setMessage(t("未能确认结果，请刷新列表后重试。", "Could not confirm the result. Refresh before trying again."));
      }
    } finally {
      if (ticket === request.current) setBusy(false);
    }
  }

  return <>
    <button type="button" data-danger disabled={disabled} onClick={() => submit()} aria-haspopup="dialog"
      aria-label={t("删除", "Delete")} title={t("删除", "Delete")}>{children}</button>
    {open && <ConfirmDialog destructive busy={busy && !!review} hideConfirm={!canDelete} confirmDisabled={disabled}
      title={blocked ? t("请先调整专题", "Update guides first") :
        t(`删除选中的 ${ids.length} 个站点？`, `Delete ${ids.length} selected ${ids.length === 1 ? "site" : "sites"}?`)}
      description={<span role="status">
        {stale ? t("部分站点已被删除，请刷新列表。", "Some sites are no longer available. Refresh the list.")
          : !review ? message || t("正在核对已发布专题…", "Checking published guides…")
          : blocked ? t("删除后有专题将失去最后一个站点。请先替换站点并更新发布，或撤下专题。", "Some guides would lose their last site. Replace it and republish, or unpublish these guides first.")
          : t("站点将从导航和相关专题中移除。30 天内可在「回收站与备份」恢复。", "Sites will leave the directory and guides. Restore them from Trash & backups within 30 days.")}
      </span>}
      cancelLabel={t("取消", "Cancel")} confirmLabel={busy ? t("移入中…", "Moving…") : t("移入回收站", "Move to trash")}
      onCancel={close} onConfirm={() => { if (review) void submit(review.revision); }}>
      {review && !stale && <div className={css.removal}>
        {message && <p role="status">{message}</p>}
        <p>{review.sites.join(t("、", ", "))}</p>
        {review.affected.length > 0 && <>
          <strong>{t("受影响的已发布专题", "Affected published guides")}</strong>
          {review.affected.map(guide => <Link key={guide.id} href={"/admin/guides?edit=" + encodeURIComponent(guide.id)}>
            <span>{t(guide.title, guide.titleEn || guide.title)} ↗</span>
            <small data-blocked={!guide.remaining}>{guide.remaining
              ? t(`剩余 ${guide.remaining} 个站点`, `${guide.remaining} remaining`)
              : t("将无法访问", "Would go offline")}</small>
          </Link>)}
        </>}
      </div>}
    </ConfirmDialog>}
  </>;
}
