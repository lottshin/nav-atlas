"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";

import { applyImportBatchAction } from "@/app/admin/actions";
import { getAdminIntlLocale, type AdminLocale } from "@/lib/admin-locale";
import type { CategoryWithLinks, ImportBatchRecord, LinkRecord } from "@/lib/types";
import { parseSiteFile, planImport } from "./import-preview";
import { ControlIcon } from "./control-icon";
import s from "./studio.module.css";
import css from "./import-workspace.module.css";

type Props = {
  categories: CategoryWithLinks[];
  links: LinkRecord[];
  batches: ImportBatchRecord[];
  locale: AdminLocale;
};
const pageSize = 10;

export function ImportWorkspace({ categories, links, batches, locale }: Props) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const input = useRef<HTMLInputElement>(null);
  const ticket = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [items, setItems] = useState<ReturnType<typeof parseSiteFile>["items"]>([]);
  const [mode, setMode] = useState("skip");
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { rows, counts, duplicateCount } = useMemo(() => planImport(links, items), [links, items]);
  const importing = rows.length - (mode === "skip" ? duplicateCount : 0);
  const pages = Math.ceil(rows.length / pageSize);
  const date = new Intl.DateTimeFormat(getAdminIntlLocale(locale), {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
  });
  const tooLarge = t("文件和分类信息超过 1 MB，请拆成小文件分批导入。", "File and categories exceed 1 MB. Split them into smaller batches.");

  async function load(next?: File) {
    if (pending) return;
    const id = ++ticket.current;
    if (input.current) input.current.value = "";
    setError("");
    setNotice("");
    setFile(null);
    setItems([]);
    setPage(0);
    setMode("skip");
    if (!next) return;
    if (!/\.(?:json|html?)$/i.test(next.name)) return setError(t("请选择 JSON 或 HTML 文件。", "Choose a JSON or HTML file."));
    if (next.size >= 1024 * 1024) return setError(tooLarge);
    try {
      const text = await next.text();
      if (ticket.current !== id) return;
      const { items } = parseSiteFile(next.name, text);
      if (!items.length) return setError(t("未找到可导入的网站，请检查网址和文件格式。", "No sites found. Check the URLs and file format."));
      const sources = new Set(items.map(item => item.sourceCategory));
      const targets = new Map(categories.map(c => [c.name.toLowerCase(), c.id]));
      setMappings(Object.fromEntries(Array.from(sources, name => {
        const id = targets.get(name.toLowerCase());
        return [name, id ? "existing:" + id : "create:" + name];
      })));
      setFile(next);
      setItems(items);
    } catch {
      if (ticket.current === id) {
        setError(t("无法解析文件，请选择站点 JSON 或浏览器书签 HTML。", "Choose a valid site JSON or browser bookmark HTML file."));
      }
    }
  }

  async function submit() {
    if (!file || !importing || pending) return;
    const encoded = JSON.stringify(mappings);
    if (file.size + new Blob([encoded]).size > 1020 * 1024) return setError(tooLarge);
    const data = new FormData();
    data.set("importFile", file);
    data.set("mappings", encoded);
    data.set("conflictMode", mode);
    setPending(true);
    setError("");
    try {
      const result = await applyImportBatchAction(data);
      if (result.status === "backup") return setError(t("未能创建导入前备份，已停止导入。请检查存储空间和权限。", "Backup failed. Import stopped. Check storage and permissions."));
      if (result.status === "unauthorized") return setError(t("登录已过期，请重新登录。", "Your session expired. Sign in again."));
      if (result.status === "invalid") return setError(t("文件或分类无效，请检查后重新选择。", "Check the file and categories, then choose the file again."));
      setNotice(t(`已导入 ${result.imported} 条，跳过 ${result.skipped} 条。`, `Imported: ${result.imported}. Skipped: ${result.skipped}.`) +
        (result.queueFailed ? t(" 后台更新任务未能全部排队，不必重复导入。", " Some background jobs could not start. No need to import again.") : ""));
      setFile(null);
      setItems([]);
      if (input.current) input.current.value = "";
    } catch {
      setError(t("未能确认导入结果，请先刷新查看导入记录，避免重复导入。", "Could not confirm the result. Refresh and check import history before retrying."));
    } finally {
      setPending(false);
    }
  }

  const action = mode === "skip" ? t("跳过", "Skip") : mode === "overwrite" ? t("覆盖", "Overwrite") : t("保留副本", "Keep copy");
  return (
    <>
      <header className={s.head}>
        <div>
          <h1>{t("批量导入", "Import sites")}</h1>
          <p>{t("先预览，再确认。只导入网站及分类，不恢复专题或设置。", "Preview before importing. Imports sites and categories only, not guides or settings.")}</p>
        </div>
        <a className={s.secondary} href="/api/admin/export">{t("导出 JSON", "Export JSON")}</a>
      </header>
      <form id="admin-import-form" onSubmit={event => { event.preventDefault(); void submit(); }}>
        <fieldset disabled={pending} className={s.paper}>
          <input ref={input} id="admin-import-file" className={css.native} name="importFile" type="file" accept=".json,.html,.htm"
            hidden onChange={e => { if (e.target.files?.[0]) void load(e.target.files[0]); }} />
          <div className={css.drop} data-drag={dragging}
            onDragOver={e => { e.preventDefault(); if (!pending) setDragging(true); }}
            onDragLeave={e => { if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
            onDrop={e => {
              e.preventDefault();
              setDragging(false);
              if (pending) return;
              if (e.dataTransfer.files.length !== 1) {
                void load();
                setError(t("每次请拖入一个文件。", "Drop one file at a time."));
              } else void load(e.dataTransfer.files[0]);
            }}>
            <svg width="78" height="62" viewBox="0 0 88 68" fill="none" aria-hidden="true">
              <path fill="currentColor" d="M7 18q0-4 4-4h23l7 6h33q4 0 4 4v33H9z"/>
              <g stroke="currentColor" strokeWidth="2" fill="var(--studio-surface)">
                <path d="M29 8l41 3-4 48-41-3z"/><path d="M15 13 53 4l11 47-38 9z"/>
                <path d="m25 21 22-5m-20 12 14-3"/>
              </g>
              <path d="M10 59 15 32q.5-3 4-3h60q4 0 3 4l-6 26q-.6 3-4 3H14q-5 0-4-3Z" fill="currentColor" stroke="var(--studio-surface)" strokeWidth="2"/>
              <path d={file ? "m37 45 5 5 11-11" : "M45 52V38m-6 6 6-6 6 6"} stroke="var(--studio-surface)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <div aria-live="polite">
              <strong>{dragging ? t("松开以读取文件","Release to read") : file?.name || t("拖入站点列表或浏览器书签","Drop a site list or bookmarks here")}</strong>
              <small>{file ? Math.ceil(file.size / 1024) + " KB · " + t("已读取，尚未导入","Ready for review")
                : t("站点 JSON / 书签 HTML · 小于 1 MB","Site JSON / bookmark HTML · under 1 MB")}</small>
            </div>
            <div className={css.buttons}>
              <button type="button" className={s.secondary} onClick={() => input.current?.click()}>
                {file ? t("更换文件","Replace") : t("选择文件","Choose file")}
              </button>
              {file && <button type="button" className={css.clear} onClick={() => load()} aria-label={t("移除文件","Remove file")}><ControlIcon name="close"/></button>}
            </div>
          </div>
          <div className={css.policy}>
            <div><strong>{t("遇到重复网址时","Duplicate URLs")}</strong>
              <small>{mode === "skip" ? t("只导入新站点，保留已有内容。","Keep existing sites and add new ones.")
                : mode === "overwrite" ? t("用导入文件更新已有站点。","Update matching sites with file contents.")
                : t("保留原站点，再新建一份。","Create additional copies of existing sites.")}</small>
            </div>
            <div className={s.tabs} role="group" aria-label={t("重复网址处理方式","Duplicate policy")}>
              {[["skip",t("跳过","Skip")],["overwrite",t("覆盖","Replace")],["duplicate",t("保留副本","Keep both")]].map(([key,label]) =>
                <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}>{label}</button>)}
            </div>
          </div>
          {notice && <div role="status" className={s.notice}>{notice} <Link href="/admin/links?view=all">{t("查看网站", "View sites")} →</Link></div>}
          {error && <div className={css.error} role="alert">{error}</div>}
          {file && <>
            <div className={css.summary}>
              <div aria-live="polite">
                <strong>{t(`${rows.length} 条记录 · ${counts.size} 个分类`, `${rows.length} entries · ${counts.size} categories`)}</strong>
                <p className={s.tip}>{t(`重复网址 ${duplicateCount} 条（含文件内重复）`, `Duplicates: ${duplicateCount}, including repeats in this file.`)}</p>
              </div>
              <button className={s.primary} type="submit" disabled={!importing}>
                {pending ? t("导入中…", "Importing…") : !importing ? t("没有新站点", "No new sites") : t(`导入 ${importing} 条`, `Import ${importing}`)}
              </button>
            </div>
            <div className={css.mapping}>
              {Array.from(counts, ([name, count]) => (
                <label key={name}>
                  <span>{name} <small>({count})</small></span>
                  <select value={mappings[name]} onChange={event => setMappings({ ...mappings, [name]: event.target.value })}>
                    {categories.map(c => <option key={c.id} value={"existing:" + c.id}>{t("归入 ", "Move to ")}{c.name}</option>)}
                    {!categories.some(c => c.name.toLowerCase() === name.toLowerCase()) &&
                      <option value={"create:" + name}>{t("创建同名分类", "Create matching category")}</option>}
                  </select>
                </label>
              ))}
            </div>
          </>}
        </fieldset>
      </form>
      {file && <section className={s.group}>
        <div className={s.sectionHead}>
          <h2>{t("站点预览", "Site preview")}</h2>
          {pages > 1 && <div className={css.pager}>
            <button type="button" className={s.secondary} disabled={!page} onClick={() => setPage(page - 1)}>{t("上一页", "Previous")}</button>
            <span aria-live="polite">{page + 1} / {pages}</span>
            <button type="button" className={s.secondary} disabled={page + 1 === pages} onClick={() => setPage(page + 1)}>{t("下一页", "Next")}</button>
          </div>}
        </div>
        {rows.slice(page * pageSize, (page + 1) * pageSize).map(({ item, duplicate }, index) => (
          <article className={css.row} key={page * pageSize + index}>
            <div>
              <strong>{item.title}</strong>
              <small>{item.sourceCategory} · {item.url}</small>
              {item.description && <p>{item.description}</p>}
            </div>
            <span className={duplicate ? s.notice : undefined}>{duplicate ? action : t("新增", "Add")}</span>
          </article>
        ))}
      </section>}

      <section className={s.group}>
        <div className={s.sectionHead}><h2>{t("导入记录", "Import history")}</h2></div>
        {batches.map(batch => (
          <article className={css.row} key={batch.id}>
            <div>
              <strong>{batch.filename ?? batch.sourceType}</strong>
              <small>{t(`已导入 ${batch.importedCount} 条 · 跳过 ${batch.skippedCount} 条`, `Imported: ${batch.importedCount} · Skipped: ${batch.skippedCount}`)}</small>
            </div>
            <span>{date.format(new Date(batch.createdAt))}</span>
          </article>
        ))}
        {!batches.length && <p className={s.tip}>{t("首次导入后，这里会显示文件名、导入时间和处理结果。", "Import a file to see its name, date and results here.")}</p>}
      </section>
    </>
  );
}
