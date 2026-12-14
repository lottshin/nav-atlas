"use client";

import { useEffect, useRef, useState } from "react";
import { saveLinkAction } from "@/app/admin/actions";
import type { AdminLocale } from "@/lib/admin-locale";
import { prepareWebsite } from "@/lib/intake-action";
import { resolveIllustration } from "@/lib/illustrations";
import { modelMessage } from "@/lib/model-messages";
import { getDomain } from "@/lib/utils";
import { batchLimit, newEntry, planQueue, reviewed, selectable, type Entry, type Fields } from "./intake-queue";
import { ConfirmDialog } from "./confirm-dialog";
import { ControlIcon } from "./control-icon";
import { IllustrationPicker } from "./illustration-picker";
import { SitePoster } from "./site-poster";
import { ModelSetup, useWritingModel } from "./writing-model";
import ui from "./site-editor.module.css";
import css from "./batch-intake.module.css";

type Props = {
  locale: AdminLocale;
  categories: { id: string; name: string }[];
  categoryId: string;
  featured: boolean;
  initialText: string;
  onClose: (message?: string) => void;
  onSingle: () => void;
};

export function BatchIntake({ locale, categories, categoryId, featured, initialText, onClose, onSingle }: Props) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const dialog = useRef<HTMLDialogElement>(null);
  const epoch = useRef(0);
  const [text, setText] = useState(initialText);
  const [rows, setRows] = useState<Entry[]>([]);
  const [index, setIndex] = useState(0);
  const [en, setEn] = useState(locale === "en");
  const [poster, setPoster] = useState(false);
  const [saving, setSaving] = useState(false);
  const [discard, setDiscard] = useState<"close" | "restart" | "single">();
  const model = useWritingModel();
  const { urls, invalid, repeats } = planQueue(text);
  const row = rows[index];
  const draft = row?.draft;
  const category = categories.find(c => c.id === draft?.categoryId)?.name;
  const queued = rows.filter(r => r.state === "waiting");
  const reading = rows.some(r => r.state === "reading");
  const saved = rows.filter(r => r.state === "saved").length;
  const selected = rows.filter(r => selectable(r) && r.checked);
  const total = rows.filter(selectable).length;
  const unfinished = rows.length ? rows.some(r => !["saved", "duplicate"].includes(r.state)) : !!text.trim();
  const summary = (n: number) => t("已收录 " + n + " 个站点。", n + (n === 1 ? " site added." : " sites added."));
  const manual = t("没读到网页内容，可手动填写或重试。", "No page details. Edit manually or retry.");

  useEffect(() => {
    const node = dialog.current!;
    const generation = epoch;
    node.showModal();
    if (window.matchMedia("(pointer: fine)").matches) node.querySelector("textarea")?.focus();
    return () => { generation.current++; node.close(); };
  }, []);
  useEffect(() => {
    if (!unfinished) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unfinished]);

  function leave(action: "close" | "restart" | "single") {
    epoch.current++;
    setDiscard(undefined);
    if (action === "single") return onSingle();
    if (action === "close") return onClose(saved ? summary(saved) : undefined);
    setRows([]);
    setPoster(false);
    setIndex(0);
  }

  function requestClose() {
    if (saving || discard) return;
    if (unfinished) setDiscard("close");
    else leave("close");
  }

  function patch(url: string, change: Partial<Entry>) {
    setRows(prev => prev.map(item => item.url === url ? { ...item, ...change } : item));
  }

  function edit(change: Partial<Fields>) {
    const next = { ...row, draft: { ...draft, ...change }, changes: { ...row.changes, ...change } };
    patch(row.url, { ...next, checked: selectable(next) && (row.checked || (!selectable(row) && row.selection !== false
      && !!next.draft.description.trim() && !!next.draft.descriptionEn.trim() && !row.note)) });
  }

  // One fetch/model call at a time. Pausing keeps completed drafts, and a late
  // response cannot overwrite a retry or continue a discarded queue.
  async function read(items: Entry[]) {
    const id = ++epoch.current;
    for (const item of items) {
      if (id !== epoch.current) break;
      patch(item.url, { state: "reading" });
      try {
        const result = await prepareWebsite(item.url, undefined, {
          title: item.draft.title, description: item.draft.description || item.draft.descriptionEn
        });
        if (id !== epoch.current) break;
        const note = result.status === "unauthorized" ? t("请重新登录。", "Please sign in again.")
          : result.status === "invalid" ? t("网址无效。", "Invalid address.")
          : "draft" in result && result.reason ? modelMessage(result.reason, locale === "en")
          : result.status === "partial" ? manual : undefined;
        patch(item.url, reviewed(item, result, categoryId, note));
        if (result.status === "unauthorized") break;
      } catch {
        if (id !== epoch.current) break;
        patch(item.url, { state: "failed", checked: false, note: t("连接中断，请重试。", "Connection failed. Retry.") });
      }
    }
  }

  function start() {
    const next = urls.map(url => newEntry(url, categoryId));
    setRows(next);
    setIndex(0);
    void read(next);
  }

  function pause() {
    epoch.current++;
    setRows(prev => prev.map(r => r.state === "reading" ? { ...r, state: "waiting" } : r));
  }

  async function save() {
    if (saving || reading || !selected.length) return;
    setSaving(true);
    let count = saved;
    let firstError = -1;
    for (const item of selected) {
      const data = new FormData();
      for (const [key, value] of Object.entries(item.draft)) data.set(key, value);
      data.set("url", item.url);
      data.set("locale", locale);
      data.set("featured", String(featured));
      try {
        const result = await saveLinkAction({ status: "idle", message: "", requestId: null, editorSessionKey: null }, data);
        if (result.status !== "success") {
          patch(item.url, { note: result.message });
          if (firstError < 0) firstError = rows.indexOf(item);
          continue;
        }
        count++;
        patch(item.url, { state: "saved", checked: false, note: result.message });
      } catch {
        patch(item.url, { note: t("保存结果未知，请重新查重。", "Save unconfirmed. Recheck this URL.") });
        if (firstError < 0) firstError = rows.indexOf(item);
        break;
      }
    }
    setSaving(false);
    if (firstError >= 0) {
      setPoster(false);
      setIndex(firstError);
    }
    else if (count === rows.filter(item => item.state !== "duplicate").length) onClose(summary(count));
    else setIndex(rows.findIndex(item => !item.checked && !["saved","duplicate"].includes(item.state)));
  }

  function label(item: Entry) {
    switch (item.state) {
      case "waiting": return t("待处理", "Queued");
      case "reading": return t("正在读取…", "Reading…");
      case "failed": return t("读取失败", "Failed");
      case "duplicate": return t("已存在，跳过", "Already listed");
      case "saved": return t("已收录", "Added");
      case "review":
        if (!selectable(item)) return t("待补全", "Incomplete");
        if (item.note || !item.draft.description.trim() || !item.draft.descriptionEn.trim()) return t("请核对", "Check details");
        return item.ai ? t("AI 已生成", "AI draft") : t("已匹配", "Matched");
    }
  }

  const progress = rows.length - queued.length - Number(reading);
  const error = urls.length > batchLimit ? t("最多 20 个网址，请分批处理。", "Split into batches of 20 URLs or fewer.")
    : invalid.length ? t("请检查第 " + invalid.slice(0, 5).join("、") + " 行的网址。", "Check URLs on lines " + invalid.slice(0, 5).join(", ") + ".") : "";
  return <>
    <dialog ref={dialog} className={ui.sheet + " " + css.dialog} data-review={!!row} aria-labelledby="batch-title"
      onCancel={e => { e.preventDefault(); requestClose(); }}>
      <header className={ui.heading}>
        <h2 id="batch-title">{t("批量收录", "Add sites")}</h2>
        {row?.state === "review" && <button className={css.toggle} aria-pressed={poster}
          onClick={() => setPoster(!poster)}>{poster ? t("返回编辑", "Edit") : t("预览", "Preview")}</button>}
        <button type="button" disabled={saving} aria-label={t("关闭", "Close")} onClick={requestClose}><ControlIcon name="close" size={22} /></button>
      </header>
      {!row ? <div className={css.input}>
        <label className={ui.field}>
          <span>{t("每行一个网址，最多 20 个", "One URL per line, up to 20")}</span>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={7} spellCheck={false}
            autoCapitalize="off" autoComplete="off" placeholder={"example.com\nhttps://example.org"} aria-invalid={!!error} />
        </label>
        <div className={css.note} role="status">
          {error ? <span className={ui.error}>{error}</span> : <>
            {t("有效网址 " + urls.length + " 个", urls.length + " valid URLs")}
            {!!repeats && t("，已合并 " + repeats + " 个重复项", " · " + repeats + " repeats removed")}
          </>}
        </div>
        <div className={css.source}>
          {model === false ? <ModelSetup en={locale === "en"} /> : model ? t("AI 将逐站生成双语简介并推荐分类。", "AI will draft bilingual copy and suggest categories.") : null}
          <div>{t("已收录的网址会跳过。核对后再保存。", "Existing sites are skipped. Review before saving.")}</div>
        </div>
      </div> : <>
        <div className={css.progress}>
          <span role="status">{saving ? t("已保存 ", "Saved ") + saved : t("已读取 ", "Reviewed ") + progress + " / " + rows.length}</span>
          <progress max={rows.length} value={saving ? saved : progress} />
          {reading ? <button onClick={pause}>{t("暂停", "Pause")}</button>
            : queued.length ? <button disabled={saving} onClick={() => read(queued)}>{t("继续读取", "Resume")}</button>
            : !saved && <button disabled={saving} onClick={() => setDiscard("restart")}>{t("修改网址", "Edit URLs")}</button>}
        </div>
        <div className={css.work}>
          <section className={css.queue} aria-label={t("收录队列", "Queue")}>
            <div className={css.selection}>
              {t("已选 ", "Selected ") + selected.length}
              <button disabled={!total || saving || reading} onClick={() => setRows(prev => prev.map(item => selectable(item) ? {
                ...item, checked: selected.length !== total, selection: selected.length !== total
              } : item))}>{selected.length === total && total ? t("取消全选", "Clear") : t("全选可收录项", "Select eligible")}</button>
            </div>
            <div className={css.list}>
              {rows.map((item, i) => <div key={item.url} className={css.item} data-active={index === i}>
                <input type="checkbox" aria-label={t("收录 ", "Include ") + item.url} disabled={saving || !selectable(item)}
                  checked={item.checked} onChange={e => patch(item.url, { checked: e.target.checked, selection: e.target.checked })} />
                <button aria-pressed={index === i} title={item.url} disabled={saving} onClick={() => setIndex(i)}>
                  <strong>{item.draft.title.trim() || getDomain(item.url)}</strong>
                  <span>{label(item)}</span>
                </button>
              </div>)}
            </div>
          </section>

          <section className={css.detail} key={row.url + String(poster)}>
            <div className={css.address}>
              <a href={row.url} rel="noopener noreferrer" target="_blank">{row.url}</a>
              {["review", "failed"].includes(row.state) && <button disabled={reading || saving} onClick={() => read([row])}>
                <ControlIcon name="refresh" size={15}/>{t("重试", "Retry")}</button>}
            </div>
            {row.note && <div className={css.note} role="status">{row.note}</div>}
            {row.state === "review" ? <div className={css.split} data-poster={poster}>
              <fieldset disabled={saving} className={ui.fields}>
                <label className={ui.field}>
                  <span>{t("名称", "Name")}</span>
                  <input value={draft.title} placeholder={getDomain(row.url)} maxLength={200}
                    onChange={e => edit({ title: e.target.value })} onFocus={() => setEn(false)} />
                </label>
                <label className={ui.field}>
                  <span>{t("分类", "Category")}</span>
                  <select value={draft.categoryId} onChange={e => edit({ categoryId: e.target.value })}>
                    <option value="" disabled>{t("选择分类", "Choose category")}</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className={ui.field}>
                  <span>{t("一句话介绍", "Description")}</span>
                  <textarea value={draft.description} rows={2} maxLength={2000} onFocus={() => setEn(false)}
                    onChange={e => edit({ description: e.target.value })} />
                </label>
                <label className={ui.field}>
                  <span>{t("英文名称", "English name")}</span>
                  <input value={draft.titleEn} placeholder={draft.title} maxLength={200} onFocus={() => setEn(true)}
                    onChange={e => edit({ titleEn: e.target.value })} />
                </label>
                <label className={ui.field}>
                  <span>{t("英文介绍", "English description")}</span>
                  <textarea value={draft.descriptionEn} rows={2} maxLength={2000} onFocus={() => setEn(true)}
                    onChange={e => edit({ descriptionEn: e.target.value })} />
                </label>
              </fieldset>
              <aside>
                <div className={ui.previewHeader}>
                  <span>{t("实时预览", "Preview")}</span>
                  <div>
                    <button aria-pressed={!en} onClick={() => setEn(false)}>中文</button>
                    <button aria-pressed={en} onClick={() => setEn(true)}>EN</button>
                  </div>
                </div>
                <SitePoster draft={{ ...draft, featured }} name={draft.title.trim() || getDomain(row.url)}
                  url={row.url} category={category} en={en} />
                <details className={ui.options}>
                  <summary>{t("封面插画", "Cover art")}<small>{draft.illustration ? t("已指定", "Custom") : t("自动匹配", "Auto")}</small></summary>
                  <div><fieldset className={ui.fields} disabled={saving}>
                    <IllustrationPicker value={draft.illustration} english={locale === "en"}
                      automatic={resolveIllustration({ ...draft, url: row.url, illustration: "", category: category || "" }).id}
                      onChange={illustration => edit({ illustration })} />
                  </fieldset></div>
                </details>
              </aside>
            </div> : <div className={css.empty}>
              {row.state === "reading" && <span className={ui.spinner} />}
              <strong>{draft.title || getDomain(row.url)}</strong>
              {label(row)}
            </div>}
          </section>
        </div>
      </>}
      <footer className={ui.footer}>
        {!row ? <>
          <button className={ui.cancel} onClick={() => unfinished ? setDiscard("single") : onSingle()}>{t("单个新增", "Single site")}</button>
          <button className={ui.primary} disabled={!urls.length || !!error} onClick={start}>{t("生成预览", "Prepare drafts")}</button>
        </> : <>
          <span>{saved ? summary(saved) : t("仅收录勾选的站点", "Only checked sites will be added")}</span>
          <button className={ui.cancel} disabled={saving} onClick={requestClose}>{unfinished ? t("取消", "Cancel") : t("完成", "Done")}</button>
          {unfinished && <button className={ui.primary} disabled={saving || reading || !selected.length} onClick={save}>
            {saving ? t("保存中…", "Saving…") : t("确认收录", "Add selected") + " (" + selected.length + ")"}
          </button>}
        </>}
      </footer>
    </dialog>
    {discard && <ConfirmDialog destructive title={t("放弃未保存的内容？", "Discard unsaved changes?")}
      description={discard === "restart" ? t("保留网址列表，清空本次生成和编辑的草稿。", "Keep the URLs and discard all drafts.")
        : t("尚未收录的内容会丢失，已保存的站点不受影响。", "Unsaved drafts will be lost. Saved sites are unaffected.")}
      confirmLabel={t("放弃", "Discard")} cancelLabel={t("继续编辑", "Keep editing")}
      onCancel={() => setDiscard(undefined)} onConfirm={() => leave(discard)} />}
  </>;
}
