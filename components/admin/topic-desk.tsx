"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { editGuide, suggestGuide, suggestTopic } from "@/app/admin/(panel)/guides/actions";
import { applyWords, guideWords, type GuideSource } from "@/lib/guide-copy";
import { modelMessage } from "@/lib/model-messages";
import { searchLabel } from "@/lib/traffic-events";
import { collectionBrief } from "@/lib/collection-brief";
import { ConfirmDialog } from "./confirm-dialog";
import { ModelSetup, useWritingModel } from "./writing-model";
import css from "./traffic-workspace.module.css";

type Plan = Extract<Awaited<ReturnType<typeof suggestTopic>>, { ok: true }>;
export type Topic = { term: string; found?: boolean; empty?: number; scopedEmpty?: number };

export function TopicDesk({ topic, en, close }: { topic: Topic; en: boolean; close: () => void }) {
  const t = (zh: string, english: string) => en ? english : zh;
  const router = useRouter();
  const enabled = useWritingModel();
  const [input, setInput] = useState(topic.term);
  const [plan, setPlan] = useState<Plan>();
  const [copy, setCopy] = useState<GuideSource>();
  const [error, setError] = useState("");
  const [phase, setPhase] = useState("");
  const [saving, setSaving] = useState(false);
  const [excluded, setExcluded] = useState<string[]>([]);
  const request = useRef(0);
  const sites = plan?.sites.filter(s => !excluded.includes(s.id)) ?? [];
  const valid = !!searchLabel(input);
  const advice = topic.found === undefined || input !== topic.term ? t("从一个读者要完成的任务出发，找出还缺哪些工具。", "Start with a reader’s task and look for missing tools.")
    : topic.found ? topic.empty ? t("现在全站已有匹配。先核对搜索结果，考虑把互补工具编成专题。", "Now found sitewide. Check the results and consider a guide to complementary tools.")
      : t("只在筛选范围内未命中。优先核对分类和用途词，避免重复收录。", "Filtered misses only. Review categories and descriptions before adding sites.")
    : t("全站仍无匹配。优先补收录，再考虑策展。", "No sitewide match. Add relevant sites before planning a guide.");
  function reset() {
    request.current++;
    setPlan(undefined); setExcluded([]); setCopy(undefined); setError(""); setPhase("");
  }

  async function run() {
    if (phase || saving || !valid) return;
    setError("");
    const id = ++request.current;
    try {
      if (copy) {
        setSaving(true);
        const result = await editGuide({ ...copy, id: "", slug: "", createdAt: "", updatedAt: "", published: false }, "draft");
        if (result.entry) {
          router.push("/admin/guides?edit=" + encodeURIComponent(result.entry.draft.id));
          close();
        } else setError(result.error === "duplicate" ? t("同名专题已存在，请调整选题。", "A guide with that name already exists. Change the topic.")
          : t("未能保存，请重新核对所选站点。","Check the selected sites and retry."));
        return;
      }
      if (!plan) {
        setPhase(t("分析选题中…","Analyzing…"));
        const result = await suggestTopic(input.trim(), en);
        if (id !== request.current) return;
        if (result.ok) setPlan(result);
        else setError(result.reason === "format" ? t("未能匹配有效站点，请重试。","No valid selection. Please retry.") : modelMessage(result.reason,en));
        return;
      }
      const source: GuideSource = { title: input.trim(), titleEn: "", intro:"", introEn:"",
        items: sites.map(site => ({ linkId:site.id, reason:"", reasonEn:"" })) };
      let draft = source;
      const fields = Object.keys(guideWords(source));
      for (const english of [false, true]) {
        const keys = fields.filter(key => key.includes("En") === english);
        setPhase(english ? t("生成英文 2 / 2","Translating 2 / 2") : t("起草中文 1 / 2","Drafting 1 / 2"));
        const result = await suggestGuide(draft, keys).catch(() => ({ ok: false, reason: "failed" } as const));
        if (id !== request.current) return;
        if (!result.ok) {
          if (!english) {
            setError(["format","insufficient"].includes(result.reason) ? t("资料不足或文案未通过检查，请调整选题。", "Insufficient evidence or invalid copy. Adjust the topic.") : modelMessage(result.reason,en));
            return;
          }
          break;
        }
        draft = applyWords(draft, result.words);
      }
      setCopy(draft);
    } catch {
      if (request.current === id) setError(t("操作结果未知，请刷新核对。","Could not confirm the result. Refresh and check."));
    } finally {
      if (request.current === id) { setPhase(""); setSaving(false); }
    }
  }
  return <ConfirmDialog wide title={copy ? t("核对专题草稿","Review guide draft") : t("选题工作台","Plan a guide")}
    description={copy ? t("保存后进入编辑器，不会直接发布。","Save to edit privately before publishing.") : advice}
    busy={saving} confirmDisabled={!valid || !!phase || (!!plan && sites.length < 2)}
    hideConfirm={!copy && (!enabled || (!!plan && plan.sites.length < 2))}
    confirmLabel={phase || (saving ? t("保存中…","Saving…") : copy ? t("保存草稿并编辑","Save & edit") :
      plan ? t("AI 生成专题","Draft with AI") : t("AI 分析选题","Analyze with AI"))}
    cancelLabel={phase ? t("停止等待","Cancel") : t("关闭","Close")}
    onCancel={() => { request.current++; close(); }} onConfirm={run}>
    <div className={css.planner}>
      {!copy && <input maxLength={48} aria-label={t("选题","Topic")} placeholder={t("例如：为游戏封面选配色","e.g. Colors for game covers")}
        value={input} disabled={!!phase} onChange={e => { reset(); setInput(e.target.value); }}/>}
      {!valid && input && <p>{t("请用简短关键词，不使用链接或联系方式。", "Use brief keywords without URLs or contact details.")}</p>}
      {!copy && <div className={css.planLinks}>
        {valid && <Link href={"/admin/links?view=all&q=" + encodeURIComponent(input.trim())}>{t("查站点库","Check sites")} ↗</Link>}
        <Link href="/admin/links?new=1">{t("补收录","Add a site")} ↗</Link>
      </div>}
      {valid && !plan && <p>{collectionBrief(input, en)}</p>}
      {enabled === false && !copy && <ModelSetup en={en} detail/>}
      {enabled && !copy && !plan && <p>{t("分析时只发送选题和候选站点的名称、简介。","Analysis uses the topic, candidate names and descriptions only.")}</p>}
      {plan && !copy && <>
        <strong>{plan.local ? t("AI 结果未通过校验，已改用站点库关键词匹配", "AI response rejected. Showing local keyword matches.") : t("建议收录方向","What to collect")}</strong><p>{plan.direction}</p>
        {plan.sites.length < 2 ? <p>{t("相关站点不足两个，建议先补收录。", "Fewer than two relevant sites. Add sources first.")}</p> :
          plan.sites.map(site => <label key={site.id}><input type="checkbox" disabled={!!phase}
            checked={!excluded.includes(site.id)} onChange={e => setExcluded(e.target.checked ? excluded.filter(x=>x!==site.id) : [...excluded,site.id])}/>{site.title}</label>)}
        <div className={css.planLinks}>
          <button disabled={!!phase} onClick={reset}>{t("重新选题","Start over")}</button>
          {!!error && sites.length >= 2 && <button disabled={!!phase} onClick={() => {
            setError("");
            setCopy({ title:input.trim(), titleEn:"", intro:"", introEn:"",
              items:sites.map(s => ({linkId:s.id,reason:"",reasonEn:""})) });
          }}>{t("保留选材，手动写作","Use selection and write manually")}</button>}
        </div>
      </>}
      {copy && <>
        <strong>{copy.title}</strong><p>{copy.intro || t("待补充简介","Introduction pending")}</p>
        {copy.items.map((row,i) => <div key={row.linkId}><strong>{i+1}. {sites[i].title}</strong><p>{row.reason || t("待补充推荐理由","Note pending")}</p></div>)}
        <details><summary>English</summary><strong>{copy.titleEn}</strong><p>{copy.introEn}</p>
          {copy.items.map((row,i) => <p key={row.linkId}>{i+1}. {row.reasonEn || "—"}</p>)}</details>
        {Object.values(guideWords(copy)).some(v=>!v) && <p>{t("部分文案待补，已保留通过校验的内容，可在编辑器中继续。","Valid suggestions were kept. Complete missing fields in the editor.")}</p>}
        <button disabled={saving} onClick={() => setCopy(undefined)}>{t("调整站点","Adjust selection")}</button>
      </>}
      {error && <p role="alert">{error}</p>}
    </div>
  </ConfirmDialog>;
}
