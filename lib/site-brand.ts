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

const directoryName = "众所周知导航";

export function siteSlogan(english: boolean, zhBrand = publicTitle(false)) {
  if (english) return "A collection of little-known corners of the web.";
  return zhBrand === publicTitle(false)
    ? directoryName + "，收藏鲜为人知的好网站。"
    : "收藏鲜为人知的好网站。";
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

export function siteAliases(name: string, brand: ReturnType<typeof displayBrand>, hostname?: string) {
  // Put the distinctive, visible directory name before broader fallbacks.
  const names = [
    brand.zh === publicTitle(false) ? directoryName : "",
    brand.zh, brand.en, brand.title, hostname || ""
  ];
  return [...new Set(names)].filter(alias => alias && alias !== name);
}

export function directoryDescription(subtitle: string, english: boolean, siteName = "") {
  const custom = customDirectoryDescription(subtitle);
  if (custom) return custom;
  const name = siteNameFor(siteName, english);
  if (english) return name + " is a curated web directory. Search by task, from picking colors to keeping a film diary, or pull the paper plane for a surprise pick.";
  const label = name === publicTitle(false) ? directoryName : name;
  return label + "，按用途找小众网站。搜「设计 配色」找灵感，搜「观影记录」找电影手账，也可以拉动纸飞机，拆开今天的网站推荐。";
}

export const brandIcons = {
  png: "/favicon-96x96.png",
  svg: "/icon.svg?v=pilot1",
  ico: "/favicon.ico?v=pilot1",
  apple: "/apple-icon.png?v=pilot1"
};
