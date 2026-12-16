import { cache } from "react";
import { notFound } from "next/navigation";
import { DirectoryShell } from "@/components/directory/directory-shell";
import { categoryHref, defaultPageSize, listingStart } from "@/lib/category-pages";
import { getCategoryPageData } from "@/lib/queries";
import { absolute, publicEnglish, siteMeta, structuredData } from "@/lib/site-meta";
import { categoryHeading, categorySummary } from "@/lib/category-copy";
import { englishTitle } from "@/lib/directory-english";
import { publicTitle } from "@/lib/site-brand";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[]; size?: string | string[] }>;
};

const readPage = cache(getCategoryPageData);

async function listing({ params, searchParams }: CategoryPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const data = await readPage(slug);
  if (!data.category || !data.searchResult) notFound();
  const raw = query.page ?? "1";
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw)) notFound();
  const start = listingStart(query, defaultPageSize);
  if (Number(raw) !== start.page || start.page > Math.max(1, Math.ceil(data.searchResult.total / start.size))) notFound();
  const rows = data.searchResult.results.slice((start.page - 1) * start.size, start.page * start.size);
  const en = await publicEnglish();
  const title = categoryHeading(data.category.name, start.page, en);
  const summary = categorySummary(data.category, rows, start.page, en);
  const path = categoryHref(data.category.slug, start.page);
  return { data, start, rows, en, title, summary, path, index: rows.length > 0 && start.size === defaultPageSize };
}

export async function generateMetadata(props: CategoryPageProps) {
  const { path, title, summary, index } = await listing(props);
  return siteMeta(path, title, summary, index);
}

export default async function CategoryPage(props: CategoryPageProps) {
  const { data, start, rows, en, title, summary, path, index } = await listing(props);
  const schema = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: title,
    isPartOf: { "@type": "WebSite", "@id": absolute("/#website") },
    description: summary, url: absolute(path), inLanguage: en ? "en" : "zh-CN",
    breadcrumb: { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: publicTitle(en), item: absolute("/") },
      { "@type": "ListItem", position: 2, name: title, item: absolute(path) }
    ] },
    mainEntity: { "@type": "ItemList", itemListElement: rows.map((site, i) => ({
      "@type": "ListItem", position: i + 1, url: site.url,
      name: en ? site.titleEn || englishTitle(site.displayTitle) : site.displayTitle
    })) }
  };
  return <>
    {index && absolute(path) && <script type="application/ld+json" dangerouslySetInnerHTML={structuredData(schema)} />}
    <DirectoryShell data={data} start={start} />
  </>;
}
