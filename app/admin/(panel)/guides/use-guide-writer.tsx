"use client";

import { useRef, useState } from "react";
import { ModelSetup, useWritingModel } from "@/components/admin/writing-model";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { applyWords, guideBatchSize, guideSource, guideWords, type GuideSource, type GuideWords } from "@/lib/guide-copy";
import { modelMessage } from "@/lib/model-messages";
import type { DescriptionError } from "@/lib/description-model";
import type { GuideSite } from "@/lib/guides";
import { suggestGuide } from "./actions";
import css from "./writing.module.css";

type Props = {
  source: GuideSource;
  sites: Map<string, GuideSite>;
  en: boolean;
  enabled: boolean;
  patch: (next: GuideSource) => void;
};

type Review = {
  original: GuideSource;
  wanted: string[];
  words: GuideWords;
  done: number;
  issue?: DescriptionError;
  waiting?: boolean;
};

export function useGuideWriter({ source, sites, en, enabled: initial, patch }: Props) {
  const enabled = useWritingModel(true, initial);
  const t = (zh: string, english: string) => en ? english : zh;
  const [review, setReview] = useState<Review | null>(null);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [undo, setUndo] = useState<{ from: GuideSource; to: GuideSource } | null>(null);
  const current = useRef(0);
  const original = guideSource(source);
  const fields = guideWords(original);
  const blanks = Object.keys(fields).filter(key => !fields[key].trim());
  const canUndo = !!undo && JSON.stringify(undo.to) === JSON.stringify(original);
  const hasContext = source.items.length > 0 || Object.values(fields).some(text => text.trim());
  const missing = source.items.some(item => !sites.has(item.linkId));

  function dismiss() {
    current.current++;
    setReview(null);
  }

  async function write(wanted: string[], confirmed = false) {
    const request = ++current.current;
    const state: Review = { original, wanted, words: {}, done: 0 };
    setExcluded([]);
    if (!hasContext || missing) {
      setReview({ ...state, issue: missing ? "invalid" : "insufficient", done: wanted.length });
      return;
    }
    // For longer guides, show how many batches are planned before the first call.
    if (!confirmed && wanted.length > guideBatchSize) {
      setReview({ ...state, waiting: true });
      return;
    }
    setReview(state);
    let next = original;
    let words: GuideWords = {};
    let issue: DescriptionError | undefined;
    for (let i = 0; i < wanted.length; i += guideBatchSize) {
      const keys = wanted.slice(i, i + guideBatchSize);
      try {
        const result = await suggestGuide(next, keys);
        if (request !== current.current) return;
        if (result.ok) {
          words = { ...words, ...result.words };
          next = applyWords(next, result.words);
        }
        const problem = result.ok ? result.issue : result.reason;
        if (problem && problem !== "format" && problem !== "insufficient") {
          issue = problem;
          break;
        }
        issue ??= problem;
        setReview({ ...state, words, done: i + keys.length, issue });
      } catch {
        if (request !== current.current) return;
        issue = "failed";
        break;
      }
    }
    setReview({ ...state, words, done: wanted.length, issue });
  }

  const names: Record<string, string> = {
    title: t("专题标题", "Title"), titleEn: t("英文标题", "English title"),
    intro: t("专题简介", "Introduction"), introEn: t("英文简介", "English introduction")
  };

  function label(key: string) {
    if (names[key]) return names[key];
    const index = Number(key.match(/\d+$/)?.[0]);
    const site = sites.get(original.items[index - 1]?.linkId);
    return index + ". " + (en && site?.titleEn || site?.title) + " · " +
      (key.includes("En") ? t("英文推荐理由", "English note") : t("推荐理由", "Note"));
  }

  function button(keys: string[], text: string, aria?: string) {
    return <button type="button" className={css.write} aria-haspopup="dialog" disabled={!!review}
      onClick={() => void write(keys)} aria-label={aria}>
      <svg width="15" height="15" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6"
        strokeLinejoin="round" strokeLinecap="round" fill="none" aria-hidden="true">
        <path d="M2 17.8l3.9-.9L17 5.8 14 2.9 2.9 14zM11.8 5l3 3M10 18h8"/>
      </svg>{text}
    </button>;
  }
  const header = !enabled ? <ModelSetup en={en} detail /> : <div className={css.tools}>
    {button(blanks.length ? blanks : Object.keys(fields), blanks.length ? t("AI 补全文案", "Fill blanks with AI") : t("AI 改写全文", "Rewrite guide with AI"))}
    {canUndo && <button type="button" className={css.undo} onClick={() => {
      patch(undo.from); setUndo(null);
    }}>{t("撤销生成", "Undo generation")}</button>}
  </div>;

  function suggest(key: string) {
    if (!enabled) return null;
    const action = fields[key]?.trim() ? t("AI 改写", "AI rewrite")
      : key.includes("En") && fields[key.replace("En", "")]?.trim() ? t("AI 翻译", "AI translate") : t("AI 生成", "AI generate");
    return button([key], action, action + (en ? " " : "") + label(key));
  }

  function error(reason: DescriptionError) {
    if (reason === "invalid") return t("请移除失效的站点，或刷新后重试。", "Remove unavailable sites or refresh and try again.");
    if (reason === "insufficient") return t("请补充专题方向或选择相关站点。", "Add a topic or select relevant sites first.");
    if (reason === "format") return t("部分文案不符合长度或语言要求，已跳过。", "Some suggestions failed the length or language checks and were skipped.");
    return modelMessage(reason, en);
  }

  function dialog() {
    if (!review) return null;
    const { wanted, waiting, done, words, issue } = review;
    const stale = JSON.stringify(original) !== JSON.stringify(review.original);
    const changes = wanted.filter(key => words[key] && words[key] !== fields[key].trim());
    const skipped = wanted.filter(key => !words[key]);
    const selected = changes.filter(key => !excluded.includes(key));
    const progress = done < wanted.length && !waiting;
    const batches = Math.ceil(wanted.length / guideBatchSize);
    const title = waiting ? t("分批起草专题文案？", "Draft in batches?")
      : progress ? t("正在起草…", "Drafting…")
      : changes.length ? t("核对文案", "Review copy")
      : issue ? t("暂时没有建议", "No suggestions") : t("与原文相同", "No changes");
    const description = stale ? t("草稿有变动，请重新生成。", "Draft changed. Please try again.")
      : waiting ? t(`共 ${wanted.length} 项，分 ${batches} 批生成。格式不符的内容会重试一次。`,
        `${wanted.length} fields in ${batches} batches. Invalid copy is retried once.`)
      : progress ? t(`第 ${Math.floor(done / guideBatchSize) + 1} / ${batches} 批 · ${wanted.length} 项文案`,
        `Batch ${Math.floor(done / guideBatchSize) + 1} of ${batches} · ${wanted.length} fields`)
      : changes.length ? t("只把勾选的内容填入草稿。", "Only checked suggestions will be applied to the draft.")
      : issue ? error(issue) : t("草稿没有改动。", "Your draft is unchanged.");
    return <ConfirmDialog wide={!!changes.length && !progress}
      title={title} description={<span role="status">{description}</span>}
      cancelLabel={progress ? t("停止", "Stop") : t("关闭", "Close")}
      confirmLabel={waiting ? t("开始生成", "Start") : t(`填入草稿 (${selected.length})`, `Apply (${selected.length})`)}
      hideConfirm={stale || progress || (!waiting && !changes.length)} confirmDisabled={!waiting && !selected.length}
      onCancel={dismiss} onConfirm={() => {
        if (stale) return;
        if (waiting) { void write(wanted, true); return; }
        const to = applyWords(original, Object.fromEntries(selected.map(key => [key, words[key]])));
        setUndo({ from: original, to });
        patch(to);
        dismiss();
      }}>
      {!progress && issue === "disabled" && <ModelSetup en={en} />}
      {!progress && !!changes.length && <>
        {issue && <p role="status" className={css.warning}>{error(issue)}{" "}
          {skipped.slice(0, 3).map(label).join(t("、", ", "))}{skipped.length > 3 ? "…" : ""}
        </p>}
        <div className={css.results}>
          {changes.map(key => <label key={key}>
            <input type="checkbox" checked={!excluded.includes(key)} onChange={e =>
              setExcluded(e.target.checked ? excluded.filter(item => item !== key) : [...excluded, key])} />
            <span>
              <strong>{label(key)}</strong>
              {fields[key].trim() && <del>{fields[key]}</del>}
              <span lang={key.includes("En") ? "en" : "zh-CN"}>{words[key]}</span>
            </span>
          </label>)}
        </div>
      </>}
    </ConfirmDialog>;
  }
  return { header, suggest, dialog: dialog() };
}
