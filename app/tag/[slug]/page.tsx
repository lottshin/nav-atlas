import { notFound } from "next/navigation";

import { DirectoryShell } from "@/components/directory/directory-shell";
import { getTagPageData } from "@/lib/queries";

type TagPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function TagPage({ params }: TagPageProps) {
  const { slug } = await params;
  const data = await getTagPageData(slug);
  if (!data.tag) notFound();

  return <DirectoryShell data={data} title={data.tag.name} />;
}
