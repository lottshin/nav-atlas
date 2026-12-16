// Only these local assets and inks may be used by either the web page or the PNG renderer.
export const covers = [
  ["games", "游戏", "Games", /游戏|手柄|game|gaming/i],
  ["cinema", "影像", "Film", /电影|观影|影视|剪辑|视频|movie|video|cinema|film/i],
  ["vinyl", "音乐", "Music", /音乐|声音|听歌|音效|音频|播客|music|audio|sound|podcast/i],
  ["book", "阅读", "Books", /书|阅读|论文|文献|研究|book|read|research|paper/i],
  ["camera", "摄影", "Photo", /照片|摄影|相机|图库|图片|photo|camera/i],
  ["maps", "旅行", "Travel", /地图|旅行|旅游|城市|出行|地理|map|travel|city/i],
  ["nature", "自然", "Nature", /植物|动物|自然|科学|博物|nature|science|wildlife/i],
  ["pixel", "编程", "Code", /开发|开源|代码|编程|程序|软件|code|dev|github|software/i],
  ["design", "设计", "Design", /设计|排版|字体|配色|封面|素材|模板|模版|design|font|color|ppt/i],
  ["pen", "写作", "Writing", /写作|创作|笔记|绘画|记录|writ|note|draw/i],
  ["tools", "工具", "Tools", /工具|效率|转换|办公|文件|tool|productivity|work/i],
  ["flight", "探索", "Explore", /探索|发现|随机|飞行|导航|explore|discover/i]
] as const;

export const inks = [
  ["blue", "群青", "Cobalt", "#304ec0", "#c1fa58"],
  ["pine", "松绿", "Pine", "#105647", "#d0f87d"],
  ["plum", "紫藤", "Violet", "#553790", "#ffcc83"],
  ["brick", "朱红", "Vermilion", "#a83624", "#ffe9a6"]
] as const;

export type GuideArt = {
  cover?: typeof covers[number][0];
  ink?: typeof inks[number][0];
};

export function coverPath(key: NonNullable<GuideArt["cover"]>) {
  return "/guide-art/" + key + ".svg";
}

export function guideArt(guide: GuideArt & {title: string; titleEn?: string}) {
  const name = guide.title.trim() || guide.titleEn || "";
  const seed = Array.from(name).reduce((n, c) => (Math.imul(n, 31) + c.codePointAt(0)!) >>> 0, 0);
  const cover = covers.find(([key]) => key === guide.cover)
    ?? covers.find(([, , , pattern]) => pattern.test(name))
    ?? (name ? covers[seed % covers.length] : covers[covers.length - 1]);
  const ink = inks.find(([key]) => key === guide.ink) ?? inks[(seed >>> 5) % inks.length];
  return { cover, ink, src: coverPath(cover[0]), color: ink[3], accent: ink[4] };
}
