import type { SiteSettingsRecord } from "./types";

// Older installations store the former slogan in the large title field.
export function displayBrand(settings: Pick<SiteSettingsRecord, "heroTitle" | "featuredSectionTitle" | "brandMark">) {
  const [zh, en] = settings.brandMark.split("/").map(part => part.trim());
  const title = settings.heroTitle.trim();
  const label = settings.featuredSectionTitle.trim();
  return {
    zh: zh || "Nav Atlas",
    en: en || "",
    title: !title || ["FIND WHAT'S USEFUL.", "找到真正有用的"].includes(title) ? "Nav Atlas" : title,
    featured: !label || label === "本期精选推荐" ? "本期精选" : label
  };
}

export function homeTitle(siteName: string, title: string, brand: string) {
  return [...new Set([brand, title, siteName].filter(Boolean))].join(" · ");
}
