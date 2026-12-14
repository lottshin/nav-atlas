import { absolute, siteMeta, structuredData } from "@/lib/site-meta";
import { displayBrand } from "@/lib/site-brand";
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
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: brand.zh,
    alternateName: [brand.title, brand.en].filter(Boolean),
    url: absolute("/"),
    description: data.settings.heroSubtitle,
    inLanguage: ["zh-CN", "en"]
  };

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={structuredData(website)} />
    <DirectoryShell data={data} start={listingStart(query, maxPageSize)} />
  </>;
}
