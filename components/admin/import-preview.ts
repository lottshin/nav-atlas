import { parseBookmarksHtmlText, parseJsonImportText } from "@/lib/import-utils";
import { normalizeWebsiteUrl } from "@/lib/link-editor";

export function parseSiteFile(filename: string, text: string) {
  const sourceType = /\.html?$/i.test(filename) ? "bookmarks-html" as const : "json" as const;
  const parsed = sourceType === "bookmarks-html" ? parseBookmarksHtmlText(text) : parseJsonImportText(text);
  const items = parsed.map(item => ({
    ...item,
    title: item.title.trim(),
    url: item.url.trim(),
    description: item.description.trim(),
    icon: item.icon.trim(),
    sourceCategory: item.sourceCategory.trim() || "Imported",
    sortOrder: Number.isFinite(item.sortOrder) ? item.sortOrder : 0
  })).filter(item => item.title && item.url);
  return { sourceType, items };
}

// The repository processes rows in file order: a new record can collide with
// a later one even when neither URL was in the directory before import.
export function planImport(existing: { url: string }[], items: ReturnType<typeof parseSiteFile>["items"]) {
  const seen = new Set(existing.map(site => normalizeWebsiteUrl(site.url)));
  const counts = new Map<string, number>();
  let duplicateCount = 0;
  const rows = items.map(item => {
    const url = normalizeWebsiteUrl(item.url);
    const duplicate = seen.has(url);
    if (duplicate) duplicateCount++;
    seen.add(url);
    counts.set(item.sourceCategory, (counts.get(item.sourceCategory) ?? 0) + 1);
    return { item, duplicate };
  });
  return { rows, duplicateCount, counts };
}
