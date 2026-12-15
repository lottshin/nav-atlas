import { publicEnglish, siteMeta } from "@/lib/site-meta";
import { DirectoryShell } from "@/components/directory/directory-shell";
import { getSearchPageData } from "@/lib/queries";
import { compactPageSize, listingStart } from "@/lib/category-pages";

type SearchPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata() {
  return siteMeta("/search", await publicEnglish() ? "Search" : "站内搜索", undefined, false);
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const resolvedSearchParams = await searchParams;
  const data = await getSearchPageData(resolvedSearchParams);

  return <DirectoryShell data={data} start={listingStart(resolvedSearchParams, compactPageSize)} />;
}
