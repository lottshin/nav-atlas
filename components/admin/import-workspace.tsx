"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";

import { applyImportBatchAction } from "@/app/admin/actions";
import { getAdminIntlLocale, type AdminLocale } from "@/lib/admin-locale";
import type { CategoryWithLinks, ImportBatchRecord, LinkRecord } from "@/lib/types";
import { parseSiteFile, planImport } from "./import-preview";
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

  async function load(event: ChangeEvent<HTMLInputElement>) {
    const next = event.currentTarget.files?.[0];
    setError("");
    setNotice("");
    setFile(null);
    setItems([]);
    setPage(0);
    setMode("skip");
    if (!next) return;
    if (next.size >= 1024 * 1024) return setError(tooLarge);
    try {
      const text = await next.text();
      if (input.current?.files?.[0] !== next) return;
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
      if (input.current?.files?.[0] === next) {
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
          <div className={s.pair}>
            <label>{t("选择站点 JSON 或书签 HTML", "Site JSON or bookmark HTML")}
              <input ref={input} id="admin-import-file" name="importFile" type="file" accept=".json,.html,.htm" onChange={load} />
            </label>
            <label>{t("遇到重复网址时", "Duplicate URLs")}
              <select value={mode} onChange={event => setMode(event.target.value)}>
                <option value="skip">{t("跳过重复项", "Skip duplicates")}</option>
                <option value="overwrite">{t("用文件内容覆盖", "Overwrite with file contents")}</option>
                <option value="duplicate">{t("保留重复副本", "Keep duplicates")}</option>
              </select>
            </label>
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
        {!batches.length && <p>{t("还没有导入记录。", "No import history yet.")}</p>}
      </section>
    </>
  );
}
