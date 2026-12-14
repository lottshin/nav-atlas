import "server-only";
import { categoryHref, defaultPageSize } from "@/lib/category-pages";
import { getHomePageData } from "@/lib/queries";
import { getPublishedGuides } from "@/lib/guides";
import { matchDirectory } from "@/lib/directory-filter";
import { normalizeSearchParams } from "@/lib/search";

export async function publicPaths() {
  const { categories, tags, collections, savedViews, catalog } = await getHomePageData();
  const paths = new Set(["/"]);
  const guides = await getPublishedGuides(catalog);
  if (guides.length) paths.add("/guides");
  for (const guide of guides) paths.add("/guides/" + encodeURIComponent(guide.slug));
  for (const category of categories) {
    const pages = Math.ceil(category.links.length / defaultPageSize);
    for (let page = 1; page <= pages; page++) paths.add(categoryHref(category.slug, page));
  }
  for (const tag of tags) {
    if (catalog.some(link => link.tags.some(t => t.id === tag.id))) paths.add("/tag/" + encodeURIComponent(tag.slug));
  }
  for (const group of collections) {
    if (group.published && catalog.some(link => link.collections.some(c => c.id === group.id))) {
      paths.add("/collection/" + encodeURIComponent(group.slug));
    }
  }
  for (const view of savedViews) {
    if (view.published && matchDirectory(catalog, normalizeSearchParams({ ...view.queryState, status: "all" })).total) {
      paths.add("/view/" + encodeURIComponent(view.slug));
    }
  }
  return [...paths];
}
