import Link from "next/link";
import { ArrowUpRightIcon } from "@/components/icons";
import { AtlasArt } from "@/components/directory/AtlasArt";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getAdminOverviewPageData } from "@/lib/queries";
import { getDomain } from "@/lib/utils";
import { getGuideArchive } from "@/lib/guides";
import { patrolEnabled } from "@/lib/patrol";
import c from "@/components/admin/operations.module.css";
import s from "@/components/admin/studio.module.css";

export default async function Overview() {
  const locale = await getAdminLocale();
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const [data, guides, enabled] = await Promise.all([getAdminOverviewPageData(), getGuideArchive(), patrolEnabled()]);
  const { categories, linkCount, brokenCount, featuredLinks, recentLinks } = data;
  const drafts = guides.filter(entry => entry.draft.updatedAt !== entry.live?.updatedAt).length;

  return (
    <div>
      <div className={s.head}>
        <div>
          <h1>{t("工作台", "Overview")}</h1>
          <p>{t(`共收录 ${linkCount} 个网站，分为 ${categories.length} 类。`, `${linkCount} sites across ${categories.length} categories.`)}</p>
        </div>
        <Link className={s.secondary} href="/admin/guides?new=1">
          ＋ {t("写专题", "New guide")}
        </Link>
      </div>
      {categories.length ? (
        <form action="/admin/links" method="get" className={c.quick}>
          <input type="hidden" name="new" value="1"/>
          <input name="url" inputMode="url" autoComplete="off" placeholder={t("粘贴网址，开始收录", "Paste a URL to start")} aria-label={t("要收录的网址", "Site URL")}/>
          <button type="submit" className={s.primary}>＋ {t("新增站点", "Add site")}</button>
        </form>
      ) : <Link href="/admin/categories?new=1" className={s.primary}>{t("创建第一个分类", "Create your first category")}</Link>}
      <div className={c.inline}>
        <Link href="/admin/health">{enabled ? t("自动巡检中", "Auto-checks on") : t("设置巡检", "Set up checks")} →</Link>
        {brokenCount > 0 && <Link className={s.notice} href="/admin/health?filter=review">
          {t(`${brokenCount} 个链接可能失效`, `${brokenCount} possibly broken links`)} →
        </Link>}
        {drafts > 0 && <Link href="/admin/guides">{t(`${drafts} 篇专题待发布`, `${drafts} pending guides`)} →</Link>}
        <Link href="/admin/seo">{t("查看搜索表现", "Search performance")} →</Link>
      </div>
      <section className={s.group}>
        <div className={s.sectionHead}><h2>{t("首页精选", "Featured on the homepage")}</h2>
          <Link href="/admin/links?featured=true">{t("管理精选", "Manage picks")} →</Link>
        </div>
        {featuredLinks.length ? <div className={s.picks}>
          {featuredLinks.slice(0,4).map((site, i) =>
            <Link className={s.pick} key={site.id} href={"/admin/links?edit=" + encodeURIComponent(site.id)}>
              <small>{String(i+1).padStart(2,"0")}　{site.categoryName}</small>
              <div><AtlasArt title={site.title} url={site.url} category={site.categoryName} coverUrl={site.coverUrl}/></div>
              <strong>{site.title || getDomain(site.url)}</strong>
            </Link>
          )}
        </div> : <p>{t("在站点编辑器勾选「首页精选」，就能在这里看到它。", "Choose a site and mark it as featured to see it here.")}</p>}
      </section>
      <section className={s.group}>
        <div className={s.sectionHead}>
          <h2>{t("最近编辑", "Recently edited")}</h2>
          <Link href="/admin/links">{t("全部网站", "All sites")} →</Link>
        </div>
        {recentLinks.map(link =>
          <Link key={link.id} className={s.line} href={"/admin/links?edit=" + encodeURIComponent(link.id)}>
            <strong>{link.title || getDomain(link.url)}</strong>
            <span>{getDomain(link.url)}</span>
            <span>{link.categoryName}</span>
            <ArrowUpRightIcon width={19} />
          </Link>
        )}
        {!recentLinks.length && <Link href="/admin/import">{t("已有书签？从浏览器文件导入 →","Import existing bookmarks →")}</Link>}
      </section>
    </div>
  );
}
