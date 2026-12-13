import { notFound } from "next/navigation";

import { DirectoryShell } from "@/components/directory/directory-shell";
import { getCollectionPageData } from "@/lib/queries";

type CollectionPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function CollectionPage({ params }: CollectionPageProps) {
  const { slug } = await params;
  const data = await getCollectionPageData(slug);
  if (!data.collection) notFound();

  return <DirectoryShell data={data} title={data.collection.name} />;
}
