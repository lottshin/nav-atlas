import { getPublicDirectoryCatalog, searchDirectory, searchParamsFromRecord } from "@/lib/search";
import { queryWindow } from "@/lib/directory-server";
import { englishCategory, englishTitle } from "@/lib/directory-english";
import { maxPageSize } from "@/lib/directory-window";
import type { CommandItemRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const params = searchParamsFromRecord({ ...Object.fromEntries(query), status: undefined });
  const offset = Number(query.get("offset") ?? 0);
  const size = Number(query.get("size") ?? maxPageSize);
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(size) || size < 1 || size > maxPageSize ||
      params.q.length > 512) {
    return Response.json({ error: "Invalid directory query" }, { status: 400 });
  }

  const catalog = await getPublicDirectoryCatalog();
  if (query.get("mode") === "commands") {
    const english = query.get("lang") === "en";
    const { results } = await searchDirectory(params, catalog);
    const id = query.get("id");
    const matches = id === null ? results.slice(0, 32) : results.filter(site => site.id === id).slice(0, 1);
    const commands: CommandItemRecord[] = matches.map(site => ({
      id: "link-" + site.id,
      label: english ? site.titleEn || englishTitle(site.displayTitle) : site.displayTitle,
      hint: english ? englishCategory(site.categoryName) : site.categoryName,
      kind: "link",
      href: site.url
    }));
    return Response.json(commands);
  }

  return Response.json(await queryWindow(catalog, params, offset, size));
}
