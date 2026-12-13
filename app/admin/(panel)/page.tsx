import Link from "next/link";
import { ArrowUpRightIcon, SiteIcon } from "@/components/icons";
import { AtlasArt } from "@/components/directory/AtlasArt";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getAdminOverviewPageData } from "@/lib/queries";
import { englishCategory, englishTitle } from "@/lib/directory-english";
import { getDomain } from "@/lib/utils";
import { getGuideArchive } from "@/lib/guides";
import { patrolEnabled } from "@/lib/patrol";
import c from "@/components/admin/operations.module.css";
import s from "@/components/admin/studio.module.css";

function EditMark() {
  return (
    <svg width="17" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" fill="none" aria-hidden="true">
      <path d="M3 17l1-4L14.5 2.5l3 3L7 16zM12 5l3 3" />
    </svg>
  );
}

export default async function Overview() {
  const locale = await getAdminLocale();
  const en = locale === "en";
  const t = (zh: string, english: string) => en ? english : zh;
  const [data, guides, enabled] = await Promise.all([getAdminOverviewPageData(), getGuideArchive(), patrolEnabled()]);
  const { categories, linkCount, reviewCount, featuredLinks, recentLinks, links } = data;
  const drafts = guides.filter(entry => entry.draft.updatedAt !== entry.live?.updatedAt).length;
  const lookup = new Map(links.map(site => [site.id, site]));
  const guidePicks = guides.flatMap(({ live }) => {
    if (!live?.featured) return [];
    const first = live.items.find(item => lookup.has(item.linkId));
    const site = first && lookup.get(first.linkId);
    return site ? [{ guide: live, site }] : [];
  }).sort((a, b) => b.guide.updatedAt.localeCompare(a.guide.updatedAt));
  const displayName = (site: typeof links[number]) =>
    (en && site.titleEn) || (en ? englishTitle(site.title) : site.title === "yandex" ? "Yandex" : site.title) || getDomain(site.url);
  const categoryName = (name: string) => en ? englishCategory(name) : name;
  const editSite = (id: string) => "/admin/links?edit=" + encodeURIComponent(id);
  const picks = [
    ...guidePicks.map(({ guide, site }) => ({
      site, guide: true, type: t("专题", "Guide"), name: (en && guide.titleEn) || guide.title,
      href: "/admin/guides?edit=" + encodeURIComponent(guide.id)
    })),
    ...featuredLinks.slice(0, 4).map(site => ({
      site, guide: false, type: categoryName(site.categoryName), name: displayName(site), href: editSite(site.id)
    }))
  ].slice(0, 4);

  return (
    <div className={s.overview}>
      <div className={s.head}>
        <div>
          <h1>{t("工作台", "Overview")}</h1>
          <p>{t(`已收录 ${linkCount} 个网站，分为 ${categories.length} 类`, `${linkCount} sites across ${categories.length} categories`)}</p>
        </div>
        <Link className={s.secondary} href="/admin/guides?new=1">
          <EditMark />{t("写专题", "New guide")}
        </Link>
      </div>
      {categories.length ? (
        <form action="/admin/links" method="get" className={c.quick}>
          <input type="hidden" name="new" value="1"/>
          <svg width="21" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.9" fill="none" strokeLinecap="round" aria-hidden="true">
            <path d="M9.5 14.5l5-5m-2.6-3.6 2.1-2.1a4.4 4.4 0 0 1 6.2 6.2l-4.4 4.4a4.4 4.4 0 0 1-5.6.5m1.9 3.2L10 20.2A4.4 4.4 0 0 1 3.8 14l4.4-4.4a4.4 4.4 0 0 1 5.6-.5"/>
          </svg>
          <input name="url" inputMode="url" autoComplete="off" spellCheck={false} autoCapitalize="off" enterKeyHint="next"
            placeholder={t("粘贴网址，开始收录", "Paste a URL to start")} aria-label={t("要收录的网址", "Site URL")}/>
          <button type="submit" className={s.primary}>
            <svg width="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M10 3v14M3 10h14"/></svg>
            {t("新增站点", "Add site")}
          </button>
        </form>
      ) : <Link href="/admin/categories?new=1" className={s.primary}>{t("创建第一个分类", "Create your first category")}</Link>}

      <div className={c.inline}>
        {reviewCount > 0 && <Link className={s.notice} href="/admin/health?filter=review">
          <SiteIcon name="check" width={16} />
          {t(`${reviewCount} 个站点待复查`, `${reviewCount} sites to review`)}
        </Link>}
        {drafts > 0 && <Link href="/admin/guides"><SiteIcon name="note" width={16} />
          {t(`${drafts} 篇专题待发布`, `${drafts} pending guides`)}
        </Link>}
        <Link href="/admin/health">{enabled ? t("自动巡检中", "Auto-checks on") : t("设置巡检", "Set up checks")}<ArrowUpRightIcon width={16}/></Link>
        <Link href="/admin/seo">{t("搜索表现", "Search performance")}<ArrowUpRightIcon width={16}/></Link>
      </div>

      <section className={s.group}>
        <div className={s.sectionHead}>
          <h2>{t("首页精选", "Featured on the homepage")}</h2>
          <div className={s.editLinks}>
            {guidePicks.length > 0 && <Link href="/admin/guides">{t("管理专题", "Guides")} <ArrowUpRightIcon width={17}/></Link>}
            <Link href="/admin/links?featured=true">{t("管理精选", "Manage picks")} <ArrowUpRightIcon width={17}/></Link>
          </div>
        </div>
        {picks.length ? <div className={s.picks}>
          {picks.map(({site, href, name, type, guide}, i) =>
            <Link className={s.pick} key={href} href={href} data-guide={guide} title={name}>
              <small><span>{String(i+1).padStart(2,"0")}　{type}</span><EditMark/></small>
              <div><AtlasArt title={site.title} url={site.url} category={site.categoryName} coverUrl={guide ? undefined : site.coverUrl} motion/></div>
              <strong>{name}</strong>
            </Link>
          )}
        </div> : <p>{t("在站点编辑器勾选「首页精选」，就能在这里看到它。", "Choose a site and mark it as featured to see it here.")}</p>}
      </section>
      <section className={s.group}>
        <div className={s.sectionHead}>
          <h2>{t("最近编辑", "Recently edited")}</h2>
          <Link href="/admin/links">{t("全部网站", "All sites")} <ArrowUpRightIcon width={17}/></Link>
        </div>
        {recentLinks.map(site =>
          <Link key={site.id} className={s.line} href={editSite(site.id)}>
            <strong>{displayName(site)}</strong>
            <span>{getDomain(site.url)}</span>
            <span>{categoryName(site.categoryName)}</span>
            <EditMark />
          </Link>
        )}
        {!recentLinks.length && <Link href="/admin/import">{t("已有书签？从浏览器文件导入 →","Import existing bookmarks →")}</Link>}
      </section>
    </div>
  );
}
