import Link from "next/link";
import { cookies } from "next/headers";
import { FirstRun } from "@/components/admin/first-run";
import { WebsiteIcon } from "@/components/directory/website-icon";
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
  const dismissed = (await cookies()).get("atlas_setup")?.value === "hidden";
  const drafts = guides.filter(entry => entry.draft.updatedAt !== entry.live?.updatedAt).length;
  const date = new Intl.DateTimeFormat(en ? "en-US" : "zh-CN", { month: "short", day: "numeric" });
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
      <FirstRun categories={categories.map(({ id, name }) => ({ id, name }))} locale={locale}
        hasSites={linkCount > 0} featured={picks.length > 0} dismissed={dismissed}/>

      <div className={c.inline}>
        {reviewCount > 0 && <Link className={s.notice} href="/admin/health?filter=review">
          <SiteIcon name="check" width={16} />
          {t(`${reviewCount} 个站点待复查`, `${reviewCount} sites to review`)}
        </Link>}
        {drafts > 0 && <Link href="/admin/guides"><SiteIcon name="note" width={16} />
          {t(`${drafts} 篇专题待发布`, `${drafts} pending guides`)}
        </Link>}
        <Link href="/admin/health">{enabled ? t("自动巡检中", "Auto-checks on") : t("设置巡检", "Set up checks")}<ArrowUpRightIcon width={16}/></Link>
        <Link href="/admin/traffic">{t("访问统计", "Analytics")}<ArrowUpRightIcon width={16}/></Link>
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
              <div><AtlasArt title={site.title} url={site.url} category={site.categoryName} description={site.description} illustration={site.illustration} coverUrl={guide ? undefined : site.coverUrl} motion/></div>
              <strong>{name}</strong>
            </Link>
          )}
        </div> : <p>{t("在站点编辑器勾选「首页精选」，就能在这里看到它。", "Choose a site and mark it as featured to see it here.")}</p>}
      </section>
      <section className={s.group}>
        <div className={s.sectionHead}>
          <h2>{t("最近编辑", "Recently edited")}</h2>
          <Link href="/admin/links?view=all">{t("全部网站", "All sites")} <ArrowUpRightIcon width={17}/></Link>
        </div>
        {recentLinks.map(site =>
          <Link key={site.id} className={s.line} href={editSite(site.id)}>
            <div className={s.recentSite}>
              <WebsiteIcon title={displayName(site)} url={site.url} icon={site.icon} linkId={site.id} iconUrl={site.iconUrl} faviconUrl={site.faviconUrl} eager/>
              <div><strong>{displayName(site)}</strong><small>{getDomain(site.url)}</small></div>
            </div>
            <span>{categoryName(site.categoryName)}</span>
            <time dateTime={site.updatedAt}>{date.format(new Date(site.updatedAt))}</time>
            <EditMark />
          </Link>
        )}
        {!recentLinks.length && <p>{t("保存第一个网站后，最近编辑的内容会出现在这里。","Your latest changes will appear here after you save a site.")}</p>}
      </section>
    </div>
  );
}
