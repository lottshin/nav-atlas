import Link from "next/link";
import { ArrowUpRightIcon } from "@/components/icons";
import { AtlasArt } from "@/components/directory/AtlasArt";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getAdminOverviewPageData } from "@/lib/queries";
import { getDomain } from "@/lib/utils";
import s from "@/components/admin/studio.module.css";

export default async function Overview() {
  const locale = await getAdminLocale();
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const { categories, linkCount, brokenCount, featuredLinks, recentLinks } = await getAdminOverviewPageData();
  const add = categories.length ? "/admin/links?new=1" : "/admin/categories?new=1";
  return (
    <div>
      <div className={s.head}>
        <div>
          <h1>{t("工作台", "Overview")}</h1>
          <p>{t(`共收录 ${linkCount} 个网站，分为 ${categories.length} 类。`, `${linkCount} sites across ${categories.length} categories.`)}</p>
        </div>
        <Link className={s.primary} href={add}>
          ＋ {categories.length ? t("新增站点", "Add site") : t("创建第一个分类", "Add your first category")}
        </Link>
      </div>
      {brokenCount > 0 && <Link className={s.notice} href="/admin/links?status=broken">
        {t(`${brokenCount} 个链接上次检查未通过，点此复查`, `Review ${brokenCount} links that failed their last check`)} →
      </Link>}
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
