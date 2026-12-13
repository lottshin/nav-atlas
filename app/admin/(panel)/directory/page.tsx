import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import studio from "@/components/admin/studio.module.css";
import { ArrowUpRightIcon, SiteIcon } from "@/components/icons";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { englishCategory, englishTitle } from "@/lib/directory-english";
import { getGroupedCategories } from "@/lib/repository";
import { toSafeHttpUrl } from "@/lib/url-safety";
import { getDomain } from "@/lib/utils";
import s from "./directory.module.css";

export default async function AdminDirectory() {
  if (!(await auth())?.user) redirect("/admin/login");
  const [locale, categories] = await Promise.all([getAdminLocale(), getGroupedCategories()]);
  const en = locale === "en";
  const title = en ? "Site index" : "网站索引";
  const total = categories.reduce((count, category) => count + category.links.length, 0);

  return (
    <>
      <div className={studio.head}>
        <div>
          <h1>{title}</h1>
          <p>{en ? `${total} sites in ${categories.length} categories. Select a site name to edit.`
            : `共 ${total} 个网站，${categories.length} 个分类。点击站名即可编辑。`}</p>
        </div>
        <Link href="/admin/categories" className={studio.secondary}>{en ? "Manage categories" : "管理分类"}</Link>
      </div>
      {categories.length > 1 && (
        <nav className={s.jump} aria-label={en ? "Jump to category" : "跳转到分类"}>
          {categories.map(category => (
            <a key={category.id} href={"#group-" + encodeURIComponent(category.id)}>
              {en ? englishCategory(category.name) : category.name}
            </a>
          ))}
        </nav>
      )}
      {categories.map(category => (
        <section className={s.group} id={"group-" + category.id} key={category.id}>
          <h2>
            <SiteIcon name={category.icon} width={20} />
            {en ? englishCategory(category.name) : category.name}
            <small>{category.links.length}</small>
          </h2>
          <div className={s.sites}>
            {category.links.map(site => {
              const url = toSafeHttpUrl(site.url);
              const domain = getDomain(site.url);
              const name = (en ? site.titleEn || englishTitle(site.title) : site.title) || domain;
              return (
                <div className={s.row} key={site.id}>
                  <Link href={"/admin/links?edit=" + encodeURIComponent(site.id)} prefetch={false} className={s.edit}>
                    <strong>{name}</strong>
                    <span>{domain}</span>
                  </Link>
                  {url && <a href={url} target="_blank" rel="noopener noreferrer" className={s.open}
                    aria-label={(en ? "Visit " : "访问 ") + name} title={domain}>
                    <ArrowUpRightIcon width={20} />
                  </a>}
                </div>
              );
            })}
            {!category.links.length && <Link href={"/admin/links?new=1&category=" + encodeURIComponent(category.id)}
              className={studio.notice}>{en ? "Add the first site →" : "添加第一个站点 →"}</Link>}
          </div>
        </section>
      ))}
    </>
  );
}
