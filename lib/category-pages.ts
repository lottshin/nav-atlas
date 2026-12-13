export const defaultPageSize = 7;
export const compactPageSize = 6;

export function categoryHref(slug: string, page = 1, size = defaultPageSize) {
  const path = "/category/" + encodeURIComponent(slug);
  if (page === 1) return path;
  return path + "?page=" + page + (size === compactPageSize ? "&size=" + compactPageSize : "");
}
