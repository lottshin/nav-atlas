import { absolute, siteMeta, structuredData } from "@/lib/site-meta";
import { directoryDescription, displayBrand, publicTitle, siteNameFor } from "@/lib/site-brand";
import { DirectoryShell } from "@/components/directory/directory-shell";
import { getHomePageData } from "@/lib/queries";
import { listingStart } from "@/lib/category-pages";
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
  const name = siteNameFor(data.settings.siteName, false);
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    alternateName: [...new Set([publicTitle(false), publicTitle(true), brand.zh, brand.en, brand.title])].filter(alias => alias && alias !== name),
    url: absolute("/"),
    description: directoryDescription(data.settings.heroSubtitle, false),
    inLanguage: ["zh-CN", "en"]
  };

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={structuredData(website)} />
    <DirectoryShell data={data} start={listingStart(query, maxPageSize)} />
  </>;
}
