import { notFound } from "next/navigation";

import { DirectoryShell } from "@/components/directory/directory-shell";
import { getSavedViewPageData } from "@/lib/queries";

type SavedViewPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function SavedViewPage({ params }: SavedViewPageProps) {
  const { slug } = await params;
  const data = await getSavedViewPageData(slug);
  if (!data.savedView) notFound();

  return <DirectoryShell data={data} title={data.savedView.name} />;
}
