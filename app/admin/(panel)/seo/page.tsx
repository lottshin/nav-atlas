import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getStore } from "@/lib/repository";
import { publicPaths } from "@/lib/site-catalog";
import { categoryHref } from "@/lib/category-pages";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { publicOrigin } from "@/lib/site-meta";
import { directoryDescription, publicTitle } from "@/lib/site-brand";
import { SearchWorkspace } from "@/components/admin/search-workspace";
import { getGuideArchive } from "@/lib/guides";
import s from "@/components/admin/studio.module.css";
import c from "@/components/admin/operations.module.css";

export default async function Seo() {
  if (!(await auth())?.user) redirect("/admin/login");
  const [locale, paths, store, archive] = await Promise.all([getAdminLocale(), publicPaths(), getStore(),getGuideArchive()]);
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const origin = publicOrigin();
  const local = !origin || ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  const categoryCount = new Map<string, number>();
  const duplicates = new Map<string, number>();
  for (const link of store.links) categoryCount.set(link.categoryId, (categoryCount.get(link.categoryId) ?? 0) + 1);
  for (const category of store.categories) {
    const text = category.description.trim();
    if (text) duplicates.set(text, (duplicates.get(text) ?? 0) + 1);
  }
  const issues = store.categories.map(category => {
    const description = category.description.trim();
    const problem = !categoryCount.get(category.id) ? t("空分类，不进站点地图", "Empty; omitted from sitemap") :
      !description ? t("缺少分类介绍", "Missing description") :
      (duplicates.get(description) ?? 0) > 1 ? t("介绍与其他分类相同", "Duplicate description") : "";
    return { ...category, problem };
  }).filter(category => category.problem);
  const guides = paths.filter(path => path.startsWith("/guides/")).length;
  const editors: Record<string,string> = {"/":"/admin/settings", "/guides":"/admin/guides"};
  for (const category of store.categories) editors[categoryHref(category.slug)] = "/admin/links?editCategory="+encodeURIComponent(category.id);
  for (const {live} of archive) if (live?.published) editors["/guides/"+encodeURIComponent(live.slug)] = "/admin/guides?edit="+encodeURIComponent(live.id);
  const categoryPages = paths.filter(path => path.startsWith("/category/")).length;
  const groups = [
    { label: t("首页","Home"), n: 1 },
    { label: t("分类及分页","Category pages"), n: categoryPages },
    { label: t("已发布专题","Published guides"), n: guides },
    { label: t("其他公开页面","Other pages"), n: paths.length - categoryPages - guides - 1 }
  ];
  const issueRows = issues.map(item => <div className={c.advice} key={item.id}>
    <span><strong>{item.name}</strong>　{item.problem}</span>
    {categoryCount.has(item.id) ? <Link href={"/admin/links?editCategory=" + encodeURIComponent(item.id)}>{t("编辑分类","Edit category")} →</Link> :
      <Link href={"/admin/links?new=1&category=" + encodeURIComponent(item.id)}>{t("添加站点","Add site")} →</Link>}
  </div>);
  return <SearchWorkspace locale={locale} paths={paths} origin={local ? "" : origin.origin} editors={editors}>
    <div className={c.split}>
      <div className={s.snippet}>
        <div className={s.sectionHead}>
          <h2>{t("首页预览", "Homepage snippet")}</h2>
          <Link href="/admin/settings#search-sharing">{t("编辑摘要", "Edit snippet")} →</Link>
        </div>
        <small>{origin?.origin || t("尚未配置公开域名","Public origin missing")}</small>
        <strong>{publicTitle(locale === "en")}</strong>
        <p>{directoryDescription(store.settings.heroSubtitle, locale === "en", store.settings.siteName)}</p>
        {local && <p className={s.tip}>{t("当前为本地预览，请勿提交本地地址。","Local preview. Do not submit this address.")}</p>}
      </div>
      <div className={s.paper+" "+c.sitemap}>
        <div className={s.sectionHead}><h2>{t("站点地图", "Sitemap")} · {paths.length}</h2>
          <a href="/sitemap.xml" target="_blank" rel="noopener">{t("查看 XML","View XML")} ↗</a>
        </div>
        <div className={c.summary}>
          {groups.map(group => <span key={group.label}>{group.label} <b>{group.n}</b></span>)}
        </div>
        <p className={s.tip}>{t("列入站点地图不代表已被搜索引擎收录。","A sitemap entry does not guarantee indexing.")}</p>
      </div>
    </div>
    <section className={s.group}>
      <div className={s.sectionHead}><h2>{t("内容检查","Content review")}</h2><Link href="/admin/links">{t("整理分类","Edit categories")} →</Link></div>
      {!guides && <Link className={c.advice} href="/admin/guides?new=1">
        <span>{t("还没有公开专题。挑几个常用网站，写一篇解决具体问题的指南。","Start your first guide with a few tools that solve one problem.")}</span>
        <b>{t("写专题","Write a guide")} →</b>
      </Link>}
      {issueRows.slice(0,5)}
      {issues.length>5 && <details className={c.moreIssues}>
        <summary>{t("更多待处理分类", "More categories to review")} · {issues.length-5}</summary>
        {issueRows.slice(5)}
      </details>}
      {!issues.length && guides > 0 && <p className={s.tip}>{t("分类介绍齐全，暂无待处理项。","Category descriptions are complete.")}</p>}
    </section>
    <details className={c.recent}>
      <summary>{t("检查站点地图中的地址","Inspect sitemap addresses")}</summary>
      {store.categories.filter(item => categoryCount.has(item.id)).map(item => <p key={item.id}>
        <Link href={categoryHref(item.slug)} target="_blank" rel="noopener">{item.name} · {categoryCount.get(item.id)} ↗</Link>
      </p>)}
      <p><a href="/robots.txt" target="_blank" rel="noopener">robots.txt ↗</a>　<a href="/opengraph-image.png" target="_blank" rel="noopener">{t("查看分享图","Share image")} ↗</a></p>
    </details>
  </SearchWorkspace>;
}
