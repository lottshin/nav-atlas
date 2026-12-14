import { cache } from "react";
import { notFound } from "next/navigation";
import { DirectoryShell } from "@/components/directory/directory-shell";
import { categoryHref, defaultPageSize, listingStart } from "@/lib/category-pages";
import { getCategoryPageData } from "@/lib/queries";
import { siteMeta } from "@/lib/site-meta";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[]; size?: string | string[] }>;
};

const readPage = cache(getCategoryPageData);

async function listing({ params, searchParams }: CategoryPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const data = await readPage(slug);
  if (!data.category || !data.searchResult) notFound();
  const raw = query.page ?? "1";
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw)) notFound();
  const start = listingStart(query, defaultPageSize);
  if (Number(raw) !== start.page || start.page > Math.max(1, Math.ceil(data.searchResult.total / start.size))) notFound();
  return { data, category: data.category, results: data.searchResult.results, start };
}

export async function generateMetadata(props: CategoryPageProps) {
  const { category, results, start: { page, size } } = await listing(props);
  const names = results.slice((page - 1) * size, page * size).map(site => site.displayTitle);
  const summary = page === 1 && category.description ? category.description :
    names.length ? category.name + "：" + names.join("、") : undefined;
  const title = category.name + (page > 1 ? " · 第 " + page + " 页" : "");
  return siteMeta(categoryHref(category.slug, page), title, summary, results.length > 0 && size === defaultPageSize);
}

export default async function CategoryPage(props: CategoryPageProps) {
  const { data, start } = await listing(props);
  return <DirectoryShell data={data} start={start} />;
}
