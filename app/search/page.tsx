import { DirectoryShell } from "@/components/directory/directory-shell";
import { getSearchPageData } from "@/lib/queries";

type SearchPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const resolvedSearchParams = await searchParams;
  const data = await getSearchPageData(resolvedSearchParams);

  return <DirectoryShell data={data} />;
}
