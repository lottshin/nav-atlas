import Link from "next/link";
import type { Metadata } from "next";
import { PublicTraffic } from "@/components/directory/public-traffic";
import { notFound } from "next/navigation";
import { GuideArticle } from "@/components/guides/guide-article";
import { GuideControls } from "@/components/guides/language";
import { ShareGuide } from "@/components/guides/share-guide";
import s from "@/components/guides/guides.module.css";
import { readGuides } from "@/lib/guides-public";
import { getCategoryRecords } from "@/lib/repository";
import { categoryHref } from "@/lib/category-pages";
import { englishCategory } from "@/lib/directory-english";
import { absolute, siteMeta, structuredData } from "@/lib/site-meta";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> };

async function detail({ params, searchParams }: Props) {
  const { slug } = await params;
  const { guides, en: preferred, sites } = await readGuides();
  const lang = (await searchParams).lang;
  const en = lang === "en" || (lang !== "zh" && preferred);
  const guide = guides.find(item => item.slug === slug);
  if (!guide) notFound();
  const title = en && guide.titleEn || guide.title;
  const summary = en && guide.introEn || guide.intro;
  return { guide, en, sites, title, summary };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { guide, title, summary, en } = await detail(props);
  const path = "/guides/" + guide.slug;
  const meta = await siteMeta(path, title, summary.slice(0, 200), true, en);
  const url = path + "/print?lang=" + (en ? "en" : "zh") + "&v=3-" + Date.parse(guide.updatedAt);
  const images = [{ url: absolute(url) ?? url, width: 1200, height: 630, alt: title }];
  return { ...meta,
    openGraph: { ...meta.openGraph, type: "article", title, images, modifiedTime: guide.updatedAt,
      locale: en ? "en_US" : "zh_CN", url: absolute(path + (en ? "?lang=en" : "")) },
    twitter: { ...meta.twitter, card: "summary_large_image" as const, title, images } };
}

export default async function GuidePage(props: Props) {
  const { guide, sites, en, title, summary } = await detail(props);
  const ids = new Set(guide.items.map(item => sites.get(item.linkId)?.categoryId));
  const related = (await getCategoryRecords()).filter(category => ids.has(category.id));
  const schema = {
    "@context": "https://schema.org", "@type": "Article",
    headline: title, description: summary, dateModified: guide.updatedAt, url: absolute("/guides/" + guide.slug),
    inLanguage: en ? "en" : "zh-CN", isPartOf: { "@type": "CollectionPage", url: absolute("/guides") },
    image: absolute("/guides/" + guide.slug + "/print?lang=" + (en ? "en" : "zh")),
    articleBody: guide.items.map(item => en && item.reasonEn || item.reason).join("\n")
  };
  return <main lang={en ? "en" : "zh-CN"} className={s.page}>
    <PublicTraffic />
    <script type="application/ld+json" dangerouslySetInnerHTML={structuredData(schema)} />
    <nav><Link href="/guides">←　{en ? "All guides" : "全部专题"}</Link>
      <GuideControls en={en}><ShareGuide slug={guide.slug} en={en} title={title} version={Date.parse(guide.updatedAt)}/></GuideControls>
    </nav>
    <GuideArticle guide={guide} sites={sites} en={en} />
    {related.length > 0 && <footer className={s.related}>
      <span>{en ? "Explore by category" : "继续逛分类"}</span>
      {related.map(category => <Link key={category.id} href={categoryHref(category.slug)}>
        {en ? englishCategory(category.name) : category.name} ↗
      </Link>)}
    </footer>}
  </main>;
}
