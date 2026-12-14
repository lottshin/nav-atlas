"use client";

import { useEffect, useState } from "react";
import { ModelSetup, useWritingModel } from "./writing-model";
import { suggestEditorialAction } from "@/app/admin/editorial-actions";
import { modelMessage } from "@/lib/model-messages";
import { ConfirmDialog } from "./confirm-dialog";
import css from "./editorial-suggestion.module.css";

type Source = Parameters<typeof suggestEditorialAction>[0];
type Review = { source: Source; result?: Awaited<ReturnType<typeof suggestEditorialAction>> };

export function useEditorialSuggestion(source: Source, apply: (text: string) => void, active = true) {
  const enabled = useWritingModel(active);
  const [review, setReview] = useState<Review | null>(null);
  const { kind, name, existing, locale } = source;
  const en = locale === "en";
  const t = (zh: string, english: string) => en ? english : zh;
  const category = kind === "category";
  const field = category ? t("分类说明", "category description") : t("网站介绍", "site description");
  const action = existing.trim() ? t("AI 改写", "AI rewrite") : t("AI 生成", "AI generate");

  useEffect(() => {
    if (!active) setReview(null);
  }, [active]);

  async function generate() {
    if (!name.trim() || review) return;
    const request = { source };
    setReview(request);
    const result = await suggestEditorialAction(source).catch(() => ({ ok: false, reason: "failed" } as const));
    // Dismissed requests must never reopen the modal or replace a newer draft.
    setReview(pending => pending === request ? { source, result } : pending);
  }

  function dismiss() {
    setReview(null);
  }

  const missingName = category ? t("先填写分类名称", "Enter a category name first") : t("先填写网站名称", "Enter a site name first");
  const button = active && enabled === false ? <ModelSetup en={en} settings={!category} /> : active && enabled && <button type="button" aria-haspopup="dialog" className={css.write}
    aria-label={action + (en ? " " : "") + field} disabled={!name.trim()} title={!name.trim() ? missingName : undefined}
    onClick={() => void generate()}>
    <svg width="15" height="15" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6"
      strokeLinejoin="round" strokeLinecap="round" fill="none" aria-hidden="true">
      <path d="M2 17.8l3.9-.9L17 5.8 14 2.9 2.9 14zM11.8 5l3 3M10 18h8"/>
    </svg>{action}
  </button>;

  if (!review) return { button, dialog: null };
  const { source: original, result } = review;
  const stale = original.name !== name || original.existing !== existing || original.categoryId !== source.categoryId ||
    original.locale !== locale || !active;
  const text = !stale && result?.ok && result.text !== existing.trim() ? result.text : "";
  let title = t("核对" + field, "Review " + field);
  let description = t("仅填入草稿，保存后生效。", "Only the draft will change until you save.");
  if (stale) {
    title = t("草稿已变更", "Draft changed");
    description = t("请按当前内容重新生成。", "Generate again using the latest draft.");
  } else if (!result) {
    title = t("正在起草…", "Drafting…");
    description = category ? t("根据分类名称和已有站点撰写。", "Using the category name and its sites.")
      : t("根据网站名称和现有分类撰写。", "Using the site name and its categories.");
  } else if (!result.ok) {
    title = t("暂时没有建议", "No suggestion");
    description = result.reason === "invalid" ? t("请核对名称和当前内容后重试。", "Check the name and current text, then try again.")
      : result.reason === "insufficient" ? t("请补充名称或用途后重试。", "Add a more specific name or purpose.")
      : result.reason === "format" ? t("生成的介绍不符合长度或语言要求，请重试。", "The suggestion failed the length or language checks. Please retry.")
      : modelMessage(result.reason, en);
  } else if (!text) {
    title = t("与原文相同", "No changes");
    description = t("草稿没有改动。", "Your draft is unchanged.");
  }
  const dialog = <ConfirmDialog title={title} description={<span role="status">{description}</span>}
    hideConfirm={!text} cancelLabel={!result || text ? t("取消", "Cancel") : t("关闭", "Close")}
    confirmLabel={t("填入草稿", "Apply to draft")} onCancel={dismiss}
    onConfirm={() => { if (text) apply(text); dismiss(); }}>
    {text && <dl className={css.comparison}>
      {existing.trim() && <><dt>{t("原文", "Original")}</dt><dd>{existing}</dd></>}
      <dt>{t("建议", "Suggestion")}</dt><dd>{text}</dd>
    </dl>}
  </ConfirmDialog>;
  return { button, dialog };
}
