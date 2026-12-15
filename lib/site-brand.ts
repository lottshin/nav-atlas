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

export function pageTitle(english: boolean, section?: string) {
  return [section?.trim(), publicTitle(english)].filter(Boolean).join(" · ");
}

export function siteSlogan(english: boolean) {
  return english ? "A collection of little-known corners of the web." : "众所周知，收藏一些鲜为人知的好网站。";
}

// Older stores used the project name or just the English label for both locales.
export function siteNameFor(name: string, english: boolean) {
  return ["", "Nav Atlas", publicTitle(false), publicTitle(true)].includes(name.trim())
    ? publicTitle(english) : name.trim();
}

export function customDirectoryDescription(subtitle: string) {
  const text = subtitle.trim();
  return text === "按分类浏览 AI、设计、影视与高频工具网站。" ? "" : text;
}

export function directoryDescription(subtitle: string, english: boolean) {
  const custom = customDirectoryDescription(subtitle);
  if (custom) return custom;
  return siteSlogan(english) + (english
    ? " Browse design resources, developer tools and films, or tap the paper plane for a surprise pick."
    : "按分类找设计素材、开发工具、影视和实用网站，也可以点纸飞机，随机发现一个好站。");
}

export const brandIcons = {
  svg: "/icon.svg?v=pilot1",
  ico: "/favicon.ico?v=pilot1",
  apple: "/apple-icon.png?v=pilot1"
};
