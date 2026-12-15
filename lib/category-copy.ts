import { englishCategory, englishTitle } from "./directory-english";
import type { CategoryRecord, PublicDirectoryLink } from "./types";

const headings = new Map([
  ["设计灵感", ["设计灵感与素材网站", "Design inspiration and assets"]],
  ["开发工具", ["开发工具与技术文档", "Developer tools and documentation"]],
  ["搜索发现", ["搜索引擎与资料检索", "Search engines and research"]],
  ["AI 工具", ["AI 写作与创作工具", "AI writing and creative tools"]],
  ["影视娱乐", ["电影资料与观影记录", "Film databases and watchlists"]],
  ["效率协作", ["效率工具与团队协作", "Productivity and teamwork"]],
  ["实用工具", ["实用在线工具", "Online utilities"]]
]);

export function categoryHeading(name: string, page: number, en: boolean) {
  const base = headings.get(name)?.[en ? 1 : 0] ?? (en ? englishCategory(name) : name);
  return base + (page <= 1 ? "" : en ? " · Page " + page : " · 第 " + page + " 页");
}

// Replace only the stock descriptions, never a curator's own copy.
const descriptions = new Map([
  ["设计协作、灵感采集与作品展示站点。", "从选配色到找照片、插画和样机，按创作需要挑选设计素材，也可以浏览设计师的作品集。"],
  ["开发、部署、文档与工程协作工具。", "查 Web 技术文档、排查编程报错，或把前端项目部署到线上。"],
  ["高频搜索入口与快速检索站点。", "换一个搜索引擎查网页，或按书名、论文题目查找参考资料。"],
  ["聊天、生成、研究与创作类 AI 网站。", "挑选适合对话、梳理写作思路和生成视频的 AI 工具。"],
  ["影片资料、追剧记录和影视发现站点。", "查影片资料和海报、整理片单，或记录看过的电影和剧集。"],
  ["记录、组织与团队节奏管理工具。", "用团队文档沉淀知识，分配任务并跟踪项目进度。"],
  ["解决可能的疑难杂症", "查找相似网站、检查网络信息，或处理日常使用的网页链接。"]
]);

export function categorySummary(
  category: Pick<CategoryRecord, "name" | "description">,
  rows: Pick<PublicDirectoryLink, "displayTitle" | "titleEn">[], page: number, en: boolean
) {
  const description = category.description.trim();
  const stock = descriptions.get(description);
  const intro = page === 1 ? (stock ? (en ? "" : stock) : description) : "";
  const names = rows.slice(0, 4).map(row => en ? row.titleEn || englishTitle(row.displayTitle) : row.displayTitle);
  const examples = names.length ? categoryHeading(category.name, page, en) + (en ? ": " : "：") +
    names.join(en ? ", " : "、") + (en ? "." : "。") : "";
  return [intro, examples].filter(Boolean).join(en ? " " : "").slice(0, 200);
}
