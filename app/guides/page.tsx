import Link from "next/link";
import { PublicTraffic } from "@/components/directory/public-traffic";
import { AtlasArt } from "@/components/directory/AtlasArt";
import { ArrowUpRightIcon } from "@/components/icons";
import { GuideControls } from "@/components/guides/language";
import s from "@/components/guides/guides.module.css";
import { readGuides } from "@/lib/guides-public";
import { absolute, readSettings, siteMeta, structuredData } from "@/lib/site-meta";
import { displayBrand } from "@/lib/site-brand";

export async function generateMetadata() {
  const { guides, en } = await readGuides();
  return siteMeta("/guides", en ? "Guides" : "专题", en ? "Curated tools and websites, grouped by task." : "按具体用途挑选网站，看看各自适合解决什么问题。", guides.length > 0);
}

export default async function Guides() {
  const { guides, en, sites } = await readGuides();
  const brand = displayBrand(await readSettings());
  const title = en ? "Guides" : "专题";
  const schema = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: absolute("/guides"),
    mainEntity: { "@type": "ItemList", itemListElement: guides.map((guide, i) => ({
      "@type": "ListItem", position: i + 1, name: en && guide.titleEn || guide.title, url: absolute("/guides/" + guide.slug)
    })) }
  };
  return <main lang={en ? "en" : "zh-CN"} className={s.page}>
    <PublicTraffic />
    <script type="application/ld+json" dangerouslySetInnerHTML={structuredData(schema)} />
    <nav><Link href="/">←　{brand.title}</Link><GuideControls en={en}/></nav>
    <header><h1>{title}</h1><span>{guides.length} {en ? (guides.length === 1 ? "GUIDE" : "GUIDES") : "篇"}</span></header>
    {!guides.length && <p>{en ? "No guides have been published yet." : "还没有发布专题。"}</p>}
    {guides.map(guide => {
      const first = sites.get(guide.items[0].linkId)!;
      return <Link key={guide.id} className={s.card} href={"/guides/" + guide.slug} prefetch={false}>
        <div className={s.tile}><AtlasArt title={first.title} category="" url={first.url} description={first.description} illustration={first.illustration} coverUrl={first.coverUrl}/></div>
        <div>
          <small>{guide.items.length} {en ? (guide.items.length === 1 ? "SITE" : "SITES") : "个网站"}</small>
          <h2>{en && guide.titleEn || guide.title}</h2>
          <p>{en && guide.introEn || guide.intro}</p>
        </div>
        <ArrowUpRightIcon width={34}/>
      </Link>;
    })}
  </main>;
}
