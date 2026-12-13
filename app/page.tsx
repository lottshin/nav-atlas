import { absolute, siteMeta, structuredData } from "@/lib/site-meta";
import { displayBrand } from "@/lib/site-brand";
import { DirectoryShell } from "@/components/directory/directory-shell";
import { getHomePageData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return siteMeta("/");
}

export default async function HomePage() {
  const data = await getHomePageData();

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
    <DirectoryShell data={data} />
  </>;
}
