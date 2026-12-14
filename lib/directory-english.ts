// Translate only known public copy. A new or edited entry keeps the author’s wording.
const categories = new Map([
  ["漫游", "Explore"],
  ["书库", "Library"],
  ["学术", "Research"],
  ["学习", "Learning"],
  ["灵感", "Inspiration"],
  ["素材", "Assets"],
  ["模板", "Templates"],
  ["创作", "Creation"],
  ["工具", "Utilities"],
  ["开发", "Development"],
  ["影音", "Media"],
  ["游戏", "Arcade"],
  ["搜索发现", "Discovery"],
  ["AI 工具", "AI tools"],
  ["设计灵感", "Design"],
  ["影视娱乐", "Film & TV"],
  ["开发工具", "Development"],
  ["效率协作", "Productivity"],
  ["实用工具", "Utilities"],
]);

const chips = new Map([
  ["书籍搜索", "Book search"],
  ["配色灵感", "Color palettes"],
  ["图片素材", "Stock photos"],
  ["插画素材", "Illustrations"],
  ["样机素材", "Mockups"],
  ["IP检测", "IP lookup"],
  ["视频素材", "Stock video"],
]);

const titles = new Map([
  ["中国色", "Colors of China"],
  ["豆瓣电影", "Douban Movies"],
  ["yandex", "Yandex"],
  ["colorhub", "ColorHub"],
  ["Meow vps", "Meow VPS"],
  ["pexels", "Pexels"],
  ["Free illustrations", "Free Illustrations"],
]);

const descriptions = new Map([
  ["Anna’s Archive 是一个通过聚合 LibGen、Sci-Hub 和 Z-Library 等资源，构建的全球最大、完全开源且免费开放的数字图书馆和学术论文检索平台。", "Search several digital libraries for books and research papers."],
  ["一个专为设计师和艺术家提供手工精选配色方案（色板）的灵感网站，可以看到一些配色方案的点赞量。", "Browse handpicked color palettes and see which ones people like."],
  ["高清无版权图片, 个人和商业用途免费。", "Find free, high-resolution photos for personal and commercial projects."],
  ["免费的高清食物素材图片。", "Download free, high-resolution food photography."],
  ["一个高质的插画资源聚合平台，专门收集并分类整理来自全球各地的 100% 免费商用插画库、设计组件和 3D 素材。", "Browse free illustrations, design components and 3D assets."],
  ["免费在线样机生成器，允许用户在各种设备（如手机、电脑、平板和智能手表）的模板上快速预览和生成设计效果图。", "Preview your designs on phones, laptops, tablets and watches."],
  ["极简且强大的 CSS 渐变配色方案库，支持用户在线自由调节渐变角度、颜色权重及层级，并能一键复制代码用于网页设计。", "Adjust gradient colors and angles, then copy the CSS."],
  ["一个开源插画库，主打像“拼乐高”一样通过混搭发型、服装和姿势来自由创建人物角色场景。", "Mix hairstyles, outfits and poses to illustrate people and scenes."],
  ["免费不限次数，无需登录。支持130多个平台解析去水印。快手去水印，小红书去水印，快速视频、图片、实况Live图无水印下载", "Download videos, images and Live Photos from social platforms."],
  ["一个多源 IP 质量检测平台，它集成了 Maxmind、IP2Location 和 AbuseIPDB 等多个权威数据库，帮助用户一键查询指定 IP 的地理位置、机房属性、欺诈风险评分以及 Netflix 解锁情况。", "Check an IP address for location, hosting provider and fraud risk."],
  ["才华横溢的摄影作者在这里免费分享最精彩的素材图片和视频。", "Find free stock photos and videos from independent creators."],
  ["Sci-Hub 是一个致力于打破学术壁垒，为全球研究人员免费提供数千万篇学术论文和文献全文下载的知名影子图书馆。", "Find full-text research papers and journal articles."],
  ["粘贴链接，即可寻找同类型网站", "Paste a URL to discover similar websites."],
  ["免费插画平台，支持修改配色、切换背景风格，并为插画添加动态效果后导出", "Recolor illustrations, change backgrounds and add animation."],
  ["一个开源 SVG 插画库，支持实时在线自定义配色，可商用。", "Choose a color and download matching SVG illustrations."],
  ["俄罗斯最大的搜索引擎和互联网科技巨头，可以搜索一些意想不到的东西", "Explore the web from a different angle with this Russian search engine."],
  ["一个极具美感的中国传统配色方案网，录入有数百种地道传统色名（如“妃色”、“黛蓝”）。", "Explore hundreds of traditional Chinese colors and their names."],
  ["对话、总结、写作与推理辅助工具。", "Talk through ideas, summarize documents and draft text."],
  ["影片评分、清单和观影记录社区。", "Keep a film diary, rate movies and share watchlists."],
  ["文档、任务、知识库和项目组织工具。", "Organize notes, tasks and project wikis in one workspace."],
  ["高密度设计灵感与视觉作品展示社区。", "Browse visual design work for inspiration."],
  ["节奏清晰的任务追踪与产品协作工具。", "Track issues and plan projects with your product team."],
  ["面向视频与视觉创作的生成式 AI 工具。", "Create videos and images with generative AI."],
  ["开发问题排查与经验检索常用站点。", "Find answers to programming questions and troubleshoot errors."],
  ["适合查找影片资料、海报和剧集信息。", "Look up movie posters, film details and TV series."],
  ["适合系统性浏览品牌、插画与交互作品。", "Explore branding, illustration and interaction design portfolios."],
  ["Web 标准、HTML、CSS 与 JavaScript 文档。", "Look up web standards, HTML, CSS and JavaScript."],
  ["中文语境下常用的电影与剧集发现入口。", "Discover films and TV shows in a Chinese-language community."],
  ["前端应用部署与云端运行平台。", "Deploy and host frontend apps in the cloud."],
]);

export function englishCategory(name: string): string {
  return categories.get(name) ?? name;
}

export function englishTitle(title: string): string {
  return titles.get(title) ?? title;
}

export function englishDescription(description: string): string {
  return descriptions.get(description) ?? description;
}

export function englishChip(text: string | null): string | null {
  return text === null ? null : chips.get(text) ?? englishCategory(text);
}
