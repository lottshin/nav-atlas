import { englishDescription, englishTitle } from "@/lib/directory-english";
import { metadataLine } from "@/lib/description-copy";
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

// Private directories may rename a default category or give it an unrelated slug.
const categoryNames = {
  "ai-tools": ["AI 工具", "人工智能", "AI tools"],
  "design-inspiration": ["设计灵感", "设计", "灵感", "Design", "Inspiration"],
  "video-entertainment": ["影视娱乐", "影视", "影音", "Film & TV", "Media"],
  "developer-tools": ["开发工具", "开发", "编程", "Development"],
  "search-discovery": ["搜索发现", "搜索", "Discovery"],
  productivity: ["效率协作", "效率", "Productivity"],
  "useful-tools": ["实用工具", "在线工具", "工具", "Utilities", "Tools"]
};
type Topic = keyof typeof categoryNames;
type Suggestion = { slug: Topic; zh: string; en: string; specific?: boolean };

// Paired topic labels, not generated claims about a site's features, quality or pricing.
const topics: [Topic, RegExp, string, string][] = [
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

function topicFor(content: string, route: string): Suggestion | undefined {
  // Require both an action and an object, not an incidental privacy-policy link.
  if (/(?:分享|共享)链接|\bshared? links?\b/i.test(content) &&
      /检查|识别|检测|分析|反查|\b(?:check|detect|inspect|scan)\b/i.test(content) &&
      /追踪|跟踪|\btracking\b/i.test(content)) {
    const accounts = /账[号户]|帐号|用户主页|\b(?:accounts?|profiles?)\b/i.test(content);
    return {
      slug: "useful-tools", specific: true,
      zh: accounts ? "检查分享链接是否暴露账号或追踪信息。" : "检查分享链接中的追踪信息。",
      en: accounts ? "Check shared links for exposed account details or tracking data." : "Check shared links for tracking data."
    };
  }
  const hit = topics.find(([, pattern]) => pattern.test(content)) ?? topics.find(([, pattern]) => pattern.test(route));
  if (hit) return { slug: hit[0], zh: hit[2], en: hit[3] };
}

const categoryKey = (value: string) => value.trim().toLowerCase().replace(/\s+/g, "-");
const knownNames = new Set(Object.values(categoryNames).flat().map(categoryKey));

function chooseCategory(categories: Category[], text: string, topic?: Suggestion) {
  const slug = topic?.slug;
  const custom = categories.filter(item => {
    const name = item.name.trim().toLowerCase();
    return name.length >= (chinese.test(name) ? 2 : 4) && text.toLowerCase().includes(name);
  }).sort((a, b) => b.name.length - a.name.length)[0];
  if (custom && !topic?.specific && !knownNames.has(categoryKey(custom.name))) return custom;
  if (slug) {
    const preset = categories.find(item => item.slug === slug);
    if (preset) return preset;
    for (const alias of categoryNames[slug]) {
      const normalized = categoryKey(alias);
      const match = categories.find(item => categoryKey(item.name) === normalized || categoryKey(item.slug) === normalized);
      if (match) return match;
    }
  }
  return custom;
}

// Reuse a complete, action-led clause rather than cutting a long SEO paragraph.
function shortLine(description: string, headline: string, language: "zh" | "en") {
  const first = metadataLine(description, language);
  if (first) return first;
  const action = language === "zh"
    ? /^(?:对比|查看|浏览|查找|搜索|下载|绘制|制作|生成|编辑|转换|检查|识别|查询|分析|计算|预览|导出).{3,}/
    : /^(?:compare|view|browse|find|search|download|draw|create|edit|convert|check|inspect|explore|build|export)\s+\S+/i;
  for (const phrase of [...headline.split(/\s+[–—-]\s+|[|｜]/), ...description.split(/[。；;，]/)]) {
    const text = phrase.trim();
    if (!action.test(text) || /[和与及或的在并将从至把]$|\b(?:and|or|to|with|for)$/i.test(text)) continue;
    const sentence = metadataLine(/[.!?！？]$/.test(text) ? text : text + (language === "zh" ? "。" : "."), language);
    if (sentence) return sentence;
  }
  return "";
}

export function suggestIntake(url: string, source: Source | null, categories: Category[]): IntakeDraft {
  const domain = getDomain(url);
  const target = new URL(url);
  const siteLabel = (label: string) => label.toLowerCase().replace(/^www\./, "") === domain ? "" : label;
  const page = siteLabel(clean(source?.title, 140));
  const brand = siteLabel(clean(source?.siteName, 90));
  const headline = target.pathname === "/" && brand ? brand : page || brand;
  const description = clean(source?.description, 320);
  const text = [page, brand, description].join(" ");
  const topic = topicFor(text, domain + " " + target.pathname);
  const category = chooseCategory(categories, text, topic);
  const mappedTitle = englishTitle(headline);
  const mappedDescription = englishDescription(description);
  const icon = normalizeCoverUrl(source?.faviconUrl ?? "");
  const trustedIcon = icon && new URL(icon, url).origin === target.origin;
  return {
    title: headline,
    titleEn: mappedTitle !== headline || hasEnglish(headline) ? mappedTitle : hasEnglish(brand) ? brand : "",
    description: topic?.specific ? topic.zh : shortLine(description, page, "zh") || topic?.zh || "",
    descriptionEn: topic?.specific ? topic.en : shortLine(mappedDescription, page, "en") || topic?.en || "",
    categoryId: category?.id || "",
    icon: trustedIcon ? icon : ""
  };
}
