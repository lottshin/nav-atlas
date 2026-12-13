import { cache } from "react";
import { siteMeta } from "@/lib/site-meta";
import { notFound } from "next/navigation";

import { DirectoryShell } from "@/components/directory/directory-shell";
import { getSavedViewPageData } from "@/lib/queries";

type SavedViewPageProps = {
  params: Promise<{ slug: string }>;
};

const readPage = cache(getSavedViewPageData);

export async function generateMetadata({ params }: SavedViewPageProps) {
  const { slug } = await params;
  const { savedView, searchResult } = await readPage(slug);
  if (!savedView) notFound();
  const record = savedView;
  const sites = searchResult?.results ?? [];
  const summary = record.description || (sites.length ? record.name + "：" + sites.slice(0, 6).map(site => site.displayTitle).join("、") : undefined);
  return siteMeta("/view/" + encodeURIComponent(record.slug), record.name, summary, sites.length > 0);
}

export default async function SavedViewPage({ params }: SavedViewPageProps) {
  const { slug } = await params;
  const data = await readPage(slug);
  if (!data.savedView) notFound();

  return <DirectoryShell data={data} title={data.savedView.name} />;
}
