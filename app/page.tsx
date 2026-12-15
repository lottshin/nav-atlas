import { absolute, publicEnglish, siteMeta, structuredData } from "@/lib/site-meta";
import { directoryDescription, displayBrand, publicTitle, siteNameFor, siteSlogan } from "@/lib/site-brand";
import { englishCategory } from "@/lib/directory-english";
import { DirectoryShell } from "@/components/directory/directory-shell";
import { getHomePageData } from "@/lib/queries";
import { categoryHref, listingStart } from "@/lib/category-pages";
import { maxPageSize } from "@/lib/directory-window";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return siteMeta("/");
}

export default async function HomePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [data, query] = await Promise.all([getHomePageData(), searchParams]);

  const brand = displayBrand(data.settings);
  const en = await publicEnglish();
  const name = siteNameFor(data.settings.siteName, en);
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    alternateName: [...new Set([publicTitle(false), publicTitle(true), brand.zh, brand.en, brand.title])].filter(alias => alias && alias !== name),
    url: absolute("/"),
    description: directoryDescription(data.settings.heroSubtitle, en),
    slogan: siteSlogan(en),
    hasPart: data.categories.filter(category => category.links.length).map(category => ({
      "@type": "CollectionPage",
      name: en ? englishCategory(category.name) : category.name,
      url: absolute(categoryHref(category.slug))
    })),
    inLanguage: ["zh-CN", "en"]
  };

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={structuredData(website)} />
    <DirectoryShell data={data} start={listingStart(query, maxPageSize)} />
  </>;
}
