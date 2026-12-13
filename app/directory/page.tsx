import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowUpRightIcon } from "@/components/icons";
import { getHomePageData } from "@/lib/queries";
import { englishCategory, englishDescription, englishTitle } from "@/lib/directory-english";
import { summaryFor } from "@/lib/directory-summary";
import { displayBrand } from "@/lib/site-brand";
import { absolute, siteMeta, structuredData } from "@/lib/site-meta";
import { toSafeHttpUrl } from "@/lib/url-safety";
import s from "./index.module.css";

export async function generateMetadata() {
  return siteMeta("/directory", "网站索引", "按分类浏览全部收录网站、用途和直达链接。");
}

export default async function Index() {
  const en = (await cookies()).get("nav-language")?.value === "en";
  const { catalog, categories, settings } = await getHomePageData();
  const brand = displayBrand(settings);
  const title = en ? "Site index" : "网站索引";
  const groups = categories.map(category => ({
    slug: encodeURIComponent(category.slug),
    name: en ? englishCategory(category.name) : category.name,
    links: catalog.flatMap(site => {
      if (site.categoryId !== category.id) return [];
      const url = toSafeHttpUrl(site.url);
      if (!url) return [];
      return [{
        id: site.id, url,
        name: en ? site.titleEn || englishTitle(site.displayTitle) : site.displayTitle,
        description: (en ? site.descriptionEn || englishDescription(site.displayDescription) : summaryFor(site.displayDescription)) || site.normalizedDomain
      }];
    })
  })).filter(group => group.links.length);
  const sites = groups.flatMap(group => group.links);
  const schema = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: absolute("/directory"),
    mainEntity: {
      "@type": "ItemList", numberOfItems: sites.length,
      itemListElement: sites.map(({ url, name }, i) => ({ "@type": "ListItem", position: i + 1, url, name }))
    }
  };
  return (
    <main className={s.index} lang={en ? "en" : "zh-CN"}>
      <script type="application/ld+json" dangerouslySetInnerHTML={structuredData(schema)} />
      <Link href="/">←　{brand.title}</Link>
      <h1>{title}<small>{sites.length}</small></h1>
      <nav>{groups.map(group => <a key={group.slug} href={"#section-" + group.slug}>{group.name}</a>)}</nav>
      {groups.map(group => <section key={group.slug} id={"section-" + decodeURIComponent(group.slug)}>
        <h2><Link href={"/category/" + group.slug} prefetch={false}>{group.name} →</Link></h2>
        <div>{group.links.map(site => (
          <a key={site.id} href={site.url} target="_blank" rel="noopener noreferrer">
            <strong>{site.name} <ArrowUpRightIcon width={17}/></strong>
            <span>{site.description}</span>
          </a>
        ))}</div>
      </section>)}
    </main>
  );
}
