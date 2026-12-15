"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveCategoryFeedbackAction, type CategoryActionState } from "@/app/admin/actions";
import { CatPlane } from "@/components/directory/CatPlane";
import { recommendIcon } from "./category-icon-catalog";
import { QuickAdd } from "./quick-add";
import s from "./studio.module.css";
import f from "./first-run.module.css";

type Props = {
  categories: {id:string; name:string}[];
  locale: "zh" | "en";
  hasSites: boolean;
  featured: boolean;
  dismissed: boolean;
};

export function FirstRun({ categories, locale, hasSites, featured, dismissed }: Props) {
  const t = (zh:string, en:string) => locale==="zh" ? zh : en;
  const [visible, show] = useState(!hasSites && !dismissed);
  const [name, setName] = useState("");
  const [result, submit, pending] = useActionState(async (prev: CategoryActionState, form: FormData) => {
    form.set("locale", locale);
    form.set("sortOrder", "0");
    form.set("icon", recommendIcon(String(form.get("name"))));
    try { return await saveCategoryFeedbackAction(prev,form); }
    catch { return {status:"error" as const,message:t("保存失败，请重试。","Could not save. Try again.")}; }
  },{status:"idle",message:""});
  const step = hasSites ? 2 : categories.length ? 1 : 0;
  function toggle(next:boolean) {
    document.cookie = "atlas_setup=hidden; Path=/admin; SameSite=Lax; Max-Age="+(next?0:31536000);
    show(next);
  }
  if (!visible) return <>
    {categories.length ? <QuickAdd categories={categories} locale={locale}/> :
      <Link href="/admin/links?newCategory=1" className={s.primary}>{t("创建第一个分类","Create your first category")}</Link>}
    {!hasSites && <button className={f.resume} onClick={()=>toggle(true)}>{t("继续新手引导","Resume setup")} →</button>}
  </>;
  const stages = [t("创建分类","Category"),t("收录网站","First site"),t("查看首页","Preview")];
  return <section className={f.setup} aria-label={t("新手引导","Getting started")}>
    <div className={f.top}>
      <ol>{stages.map((label,i)=><li key={label} aria-current={step===i?"step":undefined} data-done={step>i}>
        <span>{step>i?"✓":i+1}</span>{label}</li>)}</ol>
      {step<2 && <button disabled={pending} onClick={()=>toggle(false)}>{t("跳过","Skip")}</button>}
    </div>
    <div className={f.head} aria-live="polite"><div>
      <h2>{[t("先给喜欢的网站分个类","Start with one category"),t("收录第一个网站","Add your first site"),t("首页已经有内容了","Your directory is live")][step]}</h2>
      <p>{[
        t("选个例子或自己起名。分类名称和图标随时能改。","Pick a suggestion or type a name. You can change it and its icon later."),
        t("粘贴网址，核对后保存。默认勾选首页精选，可以取消。","Paste a URL and review it before saving. Uncheck Featured to keep it off the banner."),
        featured?t("打开首页检查精选海报和网站链接。","Check your featured poster and link on the homepage."):t("打开首页查看站点列表，稍后可以再选首页精选。","Check the listing on your homepage. You can feature sites later.")
      ][step]}</p>
    </div><div className={f.pilot}><CatPlane/></div></div>
    {step===0 && <>
      <form action={submit} className={f.create}>
        <input required maxLength={64} name="name" autoComplete="off" value={name} disabled={pending}
          aria-label={t("分类名称","Category name")} placeholder={t("例如：设计灵感","e.g. Design inspiration")} onChange={e=>setName(e.target.value)}/>
        <button type="submit" disabled={pending || !name.trim()} className={s.primary}>{pending?t("保存中…","Saving…"):t("创建分类","Create category")}</button>
      </form>
      {result.status==="error" && <p role="alert">{result.message}</p>}
      <div className={f.examples}>
        {[t("设计灵感","Design"),t("开发工具","Development"),t("读书学习","Reading")].map(n=>
          <button key={n} disabled={pending} aria-pressed={name===n} onClick={()=>setName(n)}>{n}</button>)}
      </div>
    </>}
    {step===1 && <QuickAdd first categories={categories} locale={locale}/>}
    {step<2 ? <Link className={f.import} href="/admin/import">{t("已有收藏夹？导入浏览器书签","Already have bookmarks? Import them")} →</Link> :
      <div className={f.done}>
        <a className={s.primary} href="/" target="_blank" rel="noopener">{t("查看首页","View homepage")} ↗</a>
        <Link href="/admin/settings">{t("自定义站名","Customize name")}</Link>
        <button className={s.secondary} onClick={()=>toggle(false)}>{t("完成引导","Finish")}</button>
      </div>}
  </section>;
}
