"use client";

import { useRef, useState } from "react";
import { createBackupAction, previewRecoveryAction, removeArchiveAction, restoreArchiveAction } from "@/app/admin/actions";
import { getAdminIntlLocale, type AdminLocale } from "@/lib/admin-locale";
import type { RecoveryIndex } from "@/lib/recovery";
import type { RecoveryPreview } from "@/lib/recovery-plan";
import { SiteIcon } from "@/components/icons";
import { AtlasArt } from "@/components/directory/AtlasArt";
import { ConfirmDialog } from "./confirm-dialog";
import { ControlIcon } from "./control-icon";
import { StudioNotice } from "./studio-notice";
import s from "./studio.module.css";
import css from "./recovery-workspace.module.css";

type Item = RecoveryIndex["backups"][number] & { title?: string; detail?: string };
type Review = { item: Item; remove: boolean; preview?: RecoveryPreview };
const size = 12;

export function RecoveryWorkspace({ data, locale }: { data: RecoveryIndex; locale: AdminLocale }) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const [backups, setBackups] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [review, setReview] = useState<Review>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const ticket = useRef(0);
  const format = new Intl.DateTimeFormat(getAdminIntlLocale(locale), { dateStyle: "medium", timeStyle: "short" });
  const stamp = (date: number) => <time dateTime={new Date(date).toISOString()} suppressHydrationWarning>{format.format(date)}</time>;
  const labels = {
    manual: t("手动备份", "Manual backup"), daily: t("每日备份", "Daily backup"), import: t("导入前备份", "Before import"),
    site: t("站点", "Site"), category: t("分类", "Category")
  };
  const count = (n: number, one: string, many: string) => n + " " + (n === 1 ? one : many);
  const rows: Item[] = backups ? data.backups : data.trash.filter(r =>
    (r.title + " " + r.detail).toLowerCase().includes(query.trim().toLowerCase()));
  const pages = Math.ceil(rows.length / size);
  const current = Math.min(page, Math.max(0, pages - 1));
  const preview = review?.preview;
  const restorable = preview && (preview.sites.length + preview.categories.length > 0);
  const latest = data.backups.find(r => r.kind === "daily");

  function switchView(next: boolean) {
    setBackups(next);
    setPage(0);
    setQuery("");
    setError("");
  }

  async function backup() {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await createBackupAction();
      switchView(true);
      setNotice(t("已创建手动备份", "Manual backup created"));
    } catch { setError(t("无法确认备份结果，请刷新后检查备份列表。", "Could not confirm the backup. Refresh to check the list.")); }
    finally { setBusy(false); }
  }

  function close() {
    ticket.current++;
    setReview(undefined);
    setError("");
  }

  async function open(item: Item, remove: boolean) {
    const id = ++ticket.current;
    setNotice("");
    setError("");
    setReview({ item, remove });
    if (remove) return;
    try {
      const preview = await previewRecoveryAction(item.key);
      if (ticket.current === id) setReview({ item, remove, preview });
    } catch {
      if (ticket.current === id) setError(t("无法读取这份记录，请刷新后重试。", "Could not read this record. Refresh and retry."));
    }
  }

  async function confirm() {
    if (!review || busy) return;
    setBusy(true);
    try {
      if (review.remove) {
        await removeArchiveAction(review.item.key);
        setNotice(backups ? t("备份已删除", "Backup deleted") : t("已从回收站删除", "Removed from trash"));
      } else if (preview && restorable) {
        await restoreArchiveAction(review.item.key, preview.revision);
        setNotice(t("恢复完成", "Restore complete"));
      }
      close();
    } catch {
      setError(t("未能确认操作结果。请刷新列表，重新核对当前内容。", "Could not confirm the result. Refresh and review the current list."));
    } finally { setBusy(false); }
  }

  return <>
    <header className={s.head}>
      <div>
        <h1>{t("回收站与备份", "Trash & backups")}</h1>
        <p>{latest ? <>{t("上次自动备份 · ", "Last automatic backup · ")}{stamp(latest.created)}</>
          : t("尚无每日备份，可先手动备份。", "No daily backup yet. You can create one now.")}</p>
      </div>
      <button type="button" className={s.primary} onClick={backup} disabled={busy}>
        <ControlIcon name="add" size={17}/>{busy && !review ? t("备份中…", "Backing up…") : t("立即备份", "Back up now")}
      </button>
    </header>
    <div className={css.tools}>
      <div className={css.switcher}>
        <button aria-pressed={!backups} onClick={() => switchView(false)}>{t("回收站", "Trash")} <small>{data.trash.length}</small></button>
        <button aria-pressed={backups} onClick={() => switchView(true)}>{t("备份", "Backups")} <small>{data.backups.length}</small></button>
      </div>
      {!backups && data.trash.length > 0 && <label>
        <ControlIcon name="search"/><input type="search" aria-label={t("搜索回收站", "Search trash")}
          placeholder={t("站点、域名或分类", "Site, domain or category")} value={query}
          onChange={e => { setQuery(e.target.value); setPage(0); }}/>
      </label>}
    </div>
    {notice && <StudioNotice locale={locale} message={notice} onDismiss={() => setNotice("")} />}
    <p className={css.tip}>{backups
      ? t("保留最近 14 份每日备份、10 份导入前备份。手动备份保留到主动删除。", "The latest 14 daily and 10 pre-import backups are kept. Manual backups stay until deleted.")
      : t("删除的站点和空分类保留 30 天，恢复前可以核对内容。", "Deleted sites and empty categories stay here for 30 days. Review before restoring.")}</p>
    {!backups && data.unreadable > 0 && <p role="alert" className={css.error}>{t("部分记录无法读取，请检查存储文件。", "Some records could not be read. Check storage.")}</p>}
    {error && !review && <p role="alert" className={css.error}>{error}</p>}
    <section className={css.list}>
      {!rows.length && <div className={css.empty}>
        <div className={css.art}><AtlasArt category="" url="" title="" illustration={query ? "magnifier" : backups ? "floppy" : "carton"} motion /></div>
        <strong>{query ? t("没有匹配的记录", "No matches") : backups ? t("暂无备份", "No backups yet") : t("回收站是空的", "Trash is empty")}</strong>
        {query && <button onClick={() => setQuery("")}>{t("清除搜索", "Clear search")}</button>}
      </div>}
      {rows.slice(current * size, (current + 1) * size).map(row => <article key={row.key} className={css.row}>
        <span className={css.icon}><SiteIcon name={row.kind === "site" ? "globe" : row.kind === "category" ? "folder" : "archive"} width={21} height={21}/></span>
        <div className={css.title}>
          <strong>{row.title || labels[row.kind]}</strong>
          <span>{row.detail || t(row.sites + " 站点 · " + row.categories + " 分类 · " + row.guides + " 专题",
            [count(row.sites, "site", "sites"), count(row.categories, "category", "categories"), count(row.guides, "guide", "guides")].join(" · "))}</span>
        </div>
        <div className={css.date}>
          {stamp(row.created)}
          {row.expires && <span>{t("到期 ", "Expires ")}{stamp(row.expires)}</span>}
        </div>
        <div className={css.actions}>
          <button onClick={() => open(row, false)} disabled={busy}>{backups ? t("恢复预览", "Preview") : t("恢复", "Restore")}</button>
          {backups && <a download href={"/api/admin/export?backup=" + row.key}>{t("下载", "Download")}</a>}
          <button className={css.remove} disabled={busy} onClick={() => open(row, true)}>{t("删除", "Delete")}</button>
        </div>
      </article>)}
    </section>
    {pages > 1 && <div className={css.pager}>
      <button className={s.secondary} disabled={!current} onClick={() => setPage(current - 1)}>{t("上一页", "Previous")}</button>
      <span>{current + 1} / {pages}</span>
      <button className={s.secondary} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>{t("下一页", "Next")}</button>
    </div>}

    {backups && <p className={css.tip}>{t("备份保存在服务器上。下载的 JSON 包含专题和站点设置，不含模型密钥。在线恢复只补回缺失的站点和分类。",
      "Backups live on this server. Downloads include guides and site settings, without model keys. Online recovery adds missing sites and categories only.")}</p>}
    {review && <ConfirmDialog wide={!review.remove} destructive={review.remove} busy={busy}
      title={review.remove ? backups ? t("删除这份备份？", "Delete this backup?") : t("从回收站彻底删除？", "Delete from trash?")
        : t("恢复预览", "Restore preview")}
      description={review.remove ? <>
          <strong>{review.item.title || labels[review.item.kind]}</strong> · {stamp(review.item.created)}
          <br/>{backups ? t("这份备份将永久删除，当前目录不受影响。", "This backup will be deleted permanently. Your directory is unaffected.")
            : t("这条回收记录将永久删除。已有备份仍保留。", "This trash record will be permanently deleted. Existing backups are kept.")}
        </> : preview ? restorable
          ? t("仅补回以下缺失内容，保留现有记录。恢复的站点会直接在前台显示。", "Only the missing items below will be added. Restored sites will be public immediately.")
          : t("没有可补回的内容，当前记录会保留。", "Nothing to restore. Existing records will be kept.")
        : error ? "" : t("正在比对当前目录…", "Comparing with the live directory…")}
      confirmLabel={busy ? t("处理中…", "Working…") : review.remove ? t("永久删除", "Delete permanently") : t("确认恢复", "Restore")}
      cancelLabel={!review.remove && !restorable ? t("关闭", "Close") : t("取消", "Cancel")}
      hideConfirm={!review.remove && (!restorable || !!error)} onCancel={close} onConfirm={confirm}>
      {preview && <div className={css.preview}>
        {preview.categories.length > 0 && <p>{t("重建分类：", "Recreate categories: ")}{preview.categories.join(" · ")}</p>}
        {preview.sites.length > 0 && <ul>{preview.sites.map((site, i) =>
          <li key={i}><strong>{site.title}</strong> · {site.category}{site.featured && t(" · 精选", " · Featured")}</li>)}</ul>}
        {preview.skipped > 0 && <p>{t("已有 " + preview.skipped + " 个站点，已跳过。", "Already present: " + count(preview.skipped, "site", "sites") + " skipped.")}</p>}
        {preview.conflicts.length > 0 && <p>{t("网址或分类冲突，已跳过：", "URL or category conflicts skipped: ")}{preview.conflicts.join(" · ")}</p>}
      </div>}
      {error && <p role="alert" className={css.error}>{error}</p>}
    </ConfirmDialog>}
  </>;
}
