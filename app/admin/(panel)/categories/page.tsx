import { redirect } from "next/navigation";

export default async function AdminCategoriesPage({
  searchParams
}: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  redirect((await searchParams).new === "1" ? "/admin/links?newCategory=1" : "/admin/links");
}
