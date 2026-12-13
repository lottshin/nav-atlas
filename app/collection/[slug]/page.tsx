import { cache } from "react";
import { siteMeta } from "@/lib/site-meta";
import { notFound } from "next/navigation";

import { DirectoryShell } from "@/components/directory/directory-shell";
import { getCollectionPageData } from "@/lib/queries";

type CollectionPageProps = {
  params: Promise<{ slug: string }>;
};

const readPage = cache(getCollectionPageData);

export async function generateMetadata({ params }: CollectionPageProps) {
  const { slug } = await params;
  const { collection, searchResult } = await readPage(slug);
  if (!collection) notFound();
  const record = collection;
  const sites = searchResult?.results ?? [];
  const summary = record.description || (sites.length ? record.name + "：" + sites.slice(0, 6).map(site => site.displayTitle).join("、") : undefined);
  return siteMeta("/collection/" + encodeURIComponent(record.slug), record.name, summary, sites.length > 0);
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  const { slug } = await params;
  const data = await readPage(slug);
  if (!data.collection) notFound();

  return <DirectoryShell data={data} title={data.collection.name} />;
}
