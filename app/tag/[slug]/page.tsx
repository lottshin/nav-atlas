import { cache } from "react";
import { siteMeta } from "@/lib/site-meta";
import { notFound } from "next/navigation";

import { DirectoryShell } from "@/components/directory/directory-shell";
import { getTagPageData } from "@/lib/queries";

type TagPageProps = {
  params: Promise<{ slug: string }>;
};

const readPage = cache(getTagPageData);

export async function generateMetadata({ params }: TagPageProps) {
  const { slug } = await params;
  const { tag, searchResult } = await readPage(slug);
  if (!tag) notFound();
  const record = tag;
  const sites = searchResult?.results ?? [];
  const summary = record.description || (sites.length ? record.name + "：" + sites.slice(0, 6).map(site => site.displayTitle).join("、") : undefined);
  return siteMeta("/tag/" + encodeURIComponent(record.slug), record.name, summary, sites.length > 0);
}

export default async function TagPage({ params }: TagPageProps) {
  const { slug } = await params;
  const data = await readPage(slug);
  if (!data.tag) notFound();

  return <DirectoryShell data={data} title={data.tag.name} />;
}
