import Link from "next/link";
import { notFound } from "next/navigation";
import { GuideArticle } from "@/components/guides/guide-article";
import { Language } from "@/components/guides/language";
import s from "@/components/guides/guides.module.css";
import { readGuides } from "@/lib/guides-public";
import { absolute, siteMeta, structuredData } from "@/lib/site-meta";

type Props = { params: Promise<{ slug: string }> };

async function detail({ params }: Props) {
  const { slug } = await params;
  const { guides, en, sites } = await readGuides();
  const guide = guides.find(item => item.slug === slug);
  if (!guide) notFound();
  const title = en && guide.titleEn || guide.title;
  const summary = en && guide.introEn || guide.intro;
  return { guide, en, sites, title, summary };
}

export async function generateMetadata(props: Props) {
  const { guide, title, summary } = await detail(props);
  return siteMeta("/guides/" + guide.slug, title, summary.slice(0, 200));
}

export default async function GuidePage(props: Props) {
  const { guide, sites, en, title, summary } = await detail(props);
  const schema = {
    "@context": "https://schema.org", "@type": "Article",
    headline: title, description: summary, dateModified: guide.updatedAt, url: absolute("/guides/" + guide.slug),
    articleBody: guide.items.map(item => en && item.reasonEn || item.reason).join("\n")
  };
  return <main lang={en ? "en" : "zh-CN"} className={s.page}>
    <script type="application/ld+json" dangerouslySetInnerHTML={structuredData(schema)} />
    <nav><Link href="/guides">←　{en ? "All guides" : "全部专题"}</Link><Language en={en}/></nav>
    <GuideArticle guide={guide} sites={sites} en={en} />
  </main>;
}
