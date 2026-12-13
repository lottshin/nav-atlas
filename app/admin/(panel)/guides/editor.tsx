"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import studio from "@/components/admin/studio.module.css";
import { GuideArticle } from "@/components/guides/guide-article";
import { englishCategory, englishTitle } from "@/lib/directory-english";
import type { Guide, GuideEntry, GuideIntent, GuideSite } from "@/lib/guides";
import { getDomain } from "@/lib/utils";
import { editGuide, findSites } from "./actions";
import css from "./editor.module.css";

type Props = {
  current?: GuideEntry;
  selected: GuideSite[];
  suggestions: GuideSite[];
  categories: { id: string; name: string }[];
  en: boolean;
};

const empty: Guide = {
  id: "", title: "", titleEn: "", intro: "", introEn: "", slug: "", items: [],
  createdAt: "", updatedAt: "", published: false
};

export function Editor({ current, selected, suggestions, categories, en }: Props) {
  const router = useRouter();
  const t = (zh: string, english: string) => en ? english : zh;
  const [saved, setSaved] = useState(current);
  const [draft, setDraft] = useState(current?.draft ?? empty);
  const [sites, setSites] = useState(() => new Map(selected.map(site => [site.id, site])));
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [preview, setPreview] = useState(false);
  const [previewEn, setPreviewEn] = useState(en);
  const [search, setSearch] = useState("");
  const [options, setOptions] = useState(suggestions);
  const [searchFailed, setSearchFailed] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const used = useMemo(() => new Set(draft.items.map(item => item.linkId)), [draft.items]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved?.draft ?? empty);
  const available = options.filter(site => !used.has(site.id));
  const missing = draft.items.some(item => !sites.has(item.linkId));
  const messages: Record<string, string> = {
    title: t("请填写专题标题。", "Enter a title."),
    duplicate: t("网址已被使用，请在更多选项中换一个。", "This address is taken. Change it under Options."),
    slug: t("网址只支持英文字母、数字和短横线。", "Use letters, numbers and hyphens for the address."),
    missing: t("有站点已失效，请移除后再保存。", "Remove unavailable sites before saving."),
    stale: t("这篇专题已经在其他窗口更新，请刷新后再试。", "This guide changed in another window. Reload to continue."),
    unauthorized: t("登录已过期，请重新登录。", "Please sign in again."),
    incomplete: t("发布前请填写简介，添加至少一个网站，并为每个网站写下推荐理由。", "Add an introduction, at least one site and a note for each site to publish.")
  };

  useEffect(() => {
    if (!search.trim()) { setOptions(suggestions); setSearchFailed(false); return; }
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const hits = await findSites(search);
        if (active) { setOptions(hits); setSearchFailed(false); }
      } catch {
        if (active) setSearchFailed(true);
      }
    }, 220);
    return () => { active = false; clearTimeout(timer); };
  }, [search, suggestions]);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function patch(change: Partial<Guide>) {
    setDraft({ ...draft, ...change });
    setNotice("");
    setConfirmWithdraw(false);
  }

  function move(i: number, delta: number) {
    const items = [...draft.items];
    items.splice(i + delta, 0, ...items.splice(i, 1));
    patch({ items });
  }

  async function save(intent: GuideIntent) {
    if (pending) return;
    setPending(true);
    setConfirmWithdraw(false);
    setNotice("");
    try {
      const result = await editGuide(draft, intent);
      if (!result.entry) {
        setError(true);
        setNotice(messages[result.error] ?? t("未能保存，请检查内容后重试。", "Check your content and try again."));
        return;
      }
      setError(false);
      setSaved(result.entry);
      setDraft(result.entry.draft);
      setNotice(intent === "publish" ? t("专题已发布。", "Guide published.") :
        intent === "withdraw" ? t("已撤下，保留为草稿。", "Unpublished and kept as a draft.") :
        t("草稿已保存。", "Draft saved."));
      if (!draft.id) router.replace("/admin/guides?edit=" + result.entry.draft.id, { scroll: false });
    } catch {
      setError(true);
      setNotice(t("保存失败，请检查连接。", "Unable to save. Check the connection."));
    } finally { setPending(false); }
  }

  return <div className={css.editor}>
    <div className={studio.head}>
      <div>
        <Link href="/admin/guides" className={css.back} onClick={event => {
          if (dirty && !window.confirm(t("放弃未保存的修改？", "Discard unsaved changes?"))) event.preventDefault();
        }}>← {t("全部专题", "All guides")}</Link>
        <h1>{preview ? t("预览专题", "Preview") : draft.id ? t("编辑专题", "Edit guide") : t("新建专题", "New guide")}</h1>
      </div>
      <div className={css.actions}>
        <button className={studio.secondary} onClick={() => setPreview(!preview)}>
          {preview ? t("继续编辑", "Back to editor") : t("预览", "Preview")}
        </button>
        <button disabled={pending} className={studio.secondary} onClick={() => save("draft")}>{t("保存草稿", "Save draft")}</button>
        <button disabled={pending} className={studio.primary} onClick={() => save("publish")}>
          {saved?.live ? t("更新发布", "Publish edits") : t("发布专题", "Publish")}
        </button>
      </div>
    </div>
    <div className={css.feedback} role="status" data-error={error && !!notice}>
      {pending ? t("正在保存…", "Saving…") : notice || (dirty ? t("有未保存的修改", "Unsaved changes") :
        saved?.live ? (saved.draft.updatedAt === saved.live.updatedAt ? t("已发布", "Published") :
          t("公开版保持原样，当前为未发布的改动。", "The live version has not changed.")) :
          t("仅自己可见，发布后访客才能阅读。", "Only published guides are public."))}
      {saved?.live && <div className={css.actions}>
        <Link target="_blank" href={"/guides/" + saved.live.slug}>{t("查看公开版", "View live")} ↗</Link>
        {confirmWithdraw ? <>
          <button disabled={pending} onClick={() => save("withdraw")}>{t("确认撤下并存为草稿", "Confirm unpublish")}</button>
          <button onClick={() => setConfirmWithdraw(false)}>{t("取消", "Cancel")}</button>
        </> : <button disabled={pending} onClick={() => setConfirmWithdraw(true)}>{t("取消发布", "Unpublish")}</button>}
      </div>}
    </div>
    {missing && <p className={css.error}>{messages.missing}</p>}
    {preview ? <div className={css.preview}>
      <button className={studio.secondary} onClick={() => setPreviewEn(!previewEn)}>{previewEn ? "中文" : "EN"}</button>
      <GuideArticle guide={draft} sites={sites} en={previewEn} />
    </div> : <fieldset className={css.layout} disabled={pending}>
      <div className={css.content}>
        <div className={studio.paper}>
          <label>{t("专题标题", "Title")}
            <input name="title" maxLength={100} value={draft.title} placeholder={t("例如：从零做一款独立游戏", "e.g. Building your first indie game")}
              onChange={event => patch({ title: event.target.value })}/>
          </label>
          <label>{t("专题简介", "Introduction")}
            <textarea name="intro" rows={3} maxLength={1200} value={draft.intro}
              placeholder={t("适合谁？这些网站怎么搭配使用？", "Who is this for? How do these sites work together?")}
              onChange={event => patch({ intro: event.target.value })}/>
          </label>
          <details>
            <summary>{t("更多选项：英文版、专题网址", "Options: English copy and address")}</summary>
            <label>{t("英文标题", "English title")}
              <input name="titleEn" maxLength={160} value={draft.titleEn} onChange={event => patch({ titleEn: event.target.value })}/>
            </label>
            <label>{t("英文简介", "English introduction")}
              <textarea name="introEn" rows={3} maxLength={1800} value={draft.introEn} onChange={event => patch({ introEn: event.target.value })}/>
            </label>
            <label>{t("专题网址", "Address")}
              <input name="slug" maxLength={80} value={draft.slug} disabled={!!saved?.live} placeholder={t("留空自动生成", "Generated if blank")}
                onChange={event => patch({ slug: event.target.value })}/>
              <small>/guides/{draft.slug || "…"}</small>
            </label>
          </details>
        </div>
        <div className={css.items}>
          <h2>{t("推荐顺序", "Reading order")} · {draft.items.length}</h2>
          {!draft.items.length && <p>{t("从站点库添加网站，第一个网站的插画将成为封面。", "Pick a site to begin. The first site's illustration becomes the cover.")}</p>}
          {draft.items.map((entry, i) => {
            const site = sites.get(entry.linkId);
            const name = site ? (en ? site.titleEn || englishTitle(site.title) : site.title) : t("该站点已移除", "Missing site");
            function changeReason(key: "reason" | "reasonEn", value: string) {
              patch({ items: draft.items.map(item => item.linkId === entry.linkId ? { ...item, [key]: value } : item) });
            }
            return <div key={entry.linkId} className={studio.paper}>
              <div className={css.line}>
                <strong>{String(i + 1).padStart(2, "0")}　{name}</strong>
                <div className={css.controls}>
                  <button disabled={!i} onClick={() => move(i, -1)} aria-label={t("向上移动", "Move up") + " " + name}>↑</button>
                  <button disabled={i === draft.items.length - 1} onClick={() => move(i, 1)} aria-label={t("向下移动", "Move down") + " " + name}>↓</button>
                  <button aria-label={t("移出专题", "Remove from guide") + " " + name}
                    onClick={() => patch({ items: draft.items.filter(item => item !== entry) })}>×</button>
                </div>
              </div>
              <label>{t("推荐理由", "Why this site?")}
                <textarea name="reason" maxLength={500} rows={2} value={entry.reason}
                  placeholder={t("哪一步能用上它？有什么需要留意？", "When does this help? Any trade-offs?")}
                  onChange={event => changeReason("reason", event.target.value)} />
              </label>
              <details>
                <summary>{t("英文推荐理由", "English note")}</summary>
                <textarea name="reasonEn" aria-label={t("英文推荐理由", "English note")} rows={2} maxLength={800} value={entry.reasonEn}
                  onChange={event => changeReason("reasonEn", event.target.value)}/>
              </details>
            </div>;
          })}
        </div>
      </div>
      <aside className={studio.paper + " " + css.picker}>
        <h2>{t("从站点库添加", "Add from sites")}</h2>
        <input name="search" type="search" maxLength={200} placeholder={t("搜索名称、域名或用途", "Search by name, domain or use")}
          aria-label={t("搜索站点", "Find sites")} value={search} onChange={event => setSearch(event.target.value)}/>
        <div className={css.hits}>
          {searchFailed ? <p>{t("未能搜索，请重试。", "Search failed. Try again.")}</p>
            : draft.items.length >= 60 ? <p>{t("每篇最多 60 个网站。", "Up to 60 sites per guide.")}</p>
            : available.length ? available.map(site => {
              const category = categories.find(c => c.id === site.categoryId)?.name ?? "";
              const name = (en ? site.titleEn || englishTitle(site.title) : site.title) || getDomain(site.url);
              return <button key={site.id} aria-label={t("添加 ", "Add ") + name} onClick={() => {
                setSites(new Map(sites).set(site.id, site));
                patch({ items: [...draft.items, { linkId: site.id, reason: "", reasonEn: "" }] });
              }}>
                <span><strong>{name}</strong><small>{en ? englishCategory(category) : category} · {getDomain(site.url)}</small></span>
                <b>＋</b>
              </button>;
            }) : <p>{t("没有可添加的结果，试试其他关键词。", "No more matches. Try another search.")}</p>}
        </div>
        <Link className={css.jump} href="/admin/links?new=1" target="_blank">{t("去收录新网站", "Add a new site")} ↗</Link>
      </aside>
    </fieldset>}
  </div>;
}
