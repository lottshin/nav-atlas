import type { SiteSettingsRecord } from "./types";

// Older installations store the former slogan in the large title field.
export function displayBrand(settings: Pick<SiteSettingsRecord, "heroTitle" | "featuredSectionTitle" | "brandMark">) {
  const mark = settings.brandMark === "NAV/ATLAS" ? publicTitle(false) + "/" + publicTitle(true) : settings.brandMark;
  const [zh, en] = mark.split("/").map(part => part.trim());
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

// Older stores used the project name or just the English label for both locales.
export function siteNameFor(name: string, english: boolean) {
  return ["", "Nav Atlas", publicTitle(false), publicTitle(true)].includes(name.trim())
    ? publicTitle(english) : name.trim();
}

export function directoryDescription(subtitle: string, english: boolean) {
  if (subtitle.trim() && subtitle.trim() !== "按分类浏览 AI、设计、影视与高频工具网站。") return subtitle.trim();
  return english
    ? "As we all know is a curated website directory for design inspiration, developer tools, films and everyday utilities. Open a paper plane for a surprise pick."
    : "众所周知是一个精选网址导航站。按分类找设计灵感、开发工具、影视和实用网站，或点一下纸飞机，随机发现一个好站。";
}

export const brandIcons = {
  svg: "/icon.svg?v=pilot1",
  ico: "/favicon.ico?v=pilot1",
  apple: "/apple-icon.png?v=pilot1"
};
