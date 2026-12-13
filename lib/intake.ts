import { englishDescription, englishTitle } from "@/lib/directory-english";
import { normalizeCoverUrl } from "@/lib/link-editor";
import { getDomain } from "@/lib/utils";

type Category = { id: string; name: string; slug: string };
type Source = {
  title: string | null;
  siteName: string | null;
  description: string | null;
  faviconUrl: string | null;
};

export type IntakeDraft = {
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  icon: string;
  categoryId: string;
};

// Paired topic labels, not generated claims about a site's features, quality or pricing.
const topics: [string, RegExp, string, string][] = [
  ["ai-tools", /\b(?:generative ai|ai[- ](?:video|image|chat|assistant)|chatgpt|llms?|machine learning)\b|生成式|人工智能|大语言模型/i, "AI 创作与工具", "AI tools"],
  ["design-inspiration", /\b(?:color palettes?|colour palettes?|color schemes?|swatches)\b|色板|配色方案|色卡/i, "配色方案与色板", "Color palettes"],
  ["design-inspiration", /\b(?:stock photo\w*|illustrations?|mockups?|typography|fonts?|graphic design|design inspiration)\b|插画|样机|设计灵感|图库|字体/i, "设计灵感与素材", "Design resources"],
  ["video-entertainment", /\b(?:cinema|films?|movies?|tv series|letterboxd|imdb)\b|电影|影评|影视|剧集/i, "电影与影视", "Film and TV"],
  ["developer-tools", /\b(?:programming|developer[s]?|javascript|typescript|github|open source|api reference|code editor)\b|开发者|编程|开源|程序员/i, "软件开发", "Software development"],
  ["search-discovery", /\b(?:search engine|search the web|reverse image search|academic search)\b|搜索引擎|学术检索|以图搜图/i, "搜索与发现", "Search and discovery"],
  ["productivity", /\b(?:kanban|task management|productivity|collaboration|project management|note[- ]taking)\b|团队协作|项目管理|任务管理|效率工具/i, "效率与协作", "Productivity and collaboration"],
  ["useful-tools", /\b(?:converter|ip lookup|unit conversion|calculator|file compressor)\b|格式转换|单位换算|计算器|文件压缩/i, "在线工具", "Online utilities"],
  ["ai-tools", /\bai\b/i, "AI 相关资源", "AI resources"]
];

const chinese = /\p{Script=Han}/u;
const hasEnglish = (text: string) => !chinese.test(text) && /[a-z]{2,}/i.test(text);

function clean(text: string | null | undefined, max: number) {
  return Array.from((text || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()).slice(0, max).join("");
}

function chooseCategory(categories: Category[], text: string, slug?: string) {
  // Prefer a specific custom category over a generic built-in suggestion.
  const literal = categories.filter(item => {
    const name = item.name.trim().toLowerCase();
    return name.length >= (chinese.test(name) ? 2 : 4) && text.toLowerCase().includes(name);
  }).sort((a, b) => b.name.length - a.name.length)[0];
  return literal ?? categories.find(item => item.slug === slug);
}

export function suggestIntake(url: string, source: Source | null, categories: Category[]): IntakeDraft {
  const domain = getDomain(url);
  const target = new URL(url);
  const page = clean(source?.title, 140);
  const brand = clean(source?.siteName, 90);
  const headline = target.pathname === "/" && brand ? brand : page || brand;
  const description = clean(source?.description, 320);
  const text = [page, brand, description, domain, target.pathname].join(" ");
  const topic = topics.find(([, match]) => match.test(text));
  const category = chooseCategory(categories, text, topic?.[0]);
  const title = headline || domain;
  const mappedTitle = englishTitle(title);
  const mappedDescription = englishDescription(description);
  const icon = normalizeCoverUrl(source?.faviconUrl ?? "");
  const trustedIcon = icon && new URL(icon, url).origin === target.origin;
  return {
    title,
    titleEn: mappedTitle !== title || hasEnglish(title) ? mappedTitle : hasEnglish(brand) ? brand : domain,
    description: chinese.test(description) ? description : topic?.[2] || "",
    descriptionEn: hasEnglish(mappedDescription) ? mappedDescription : topic?.[3] || "",
    categoryId: category?.id || "",
    icon: trustedIcon ? icon : ""
  };
}
