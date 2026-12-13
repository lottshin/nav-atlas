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

// The public tab name is independent of the editable hero and page headings.
export function publicTitle(english: boolean) {
  return english ? "As we all know" : "众所周知";
}
