import { labAliases, labShelves } from "@/lib/lab-catalog";
import { wildAliases, wildShelves } from "@/lib/wild-catalog";
import { cityAliases, cityShelves } from "@/lib/city-catalog";
import { illustrationLabels, type IllustrationId } from "@/lib/illustrations";

// Order neighbours by subject: the editor offers nearby prints as alternatives.
export const shelves: { names: readonly [string, string]; ids: readonly IllustrationId[] }[] = [
  ...labShelves,
  { names: ["电子游戏", "Video games"], ids: ["gamepad", "arcade", "labHandheld", "labCartridge"] },
  ...wildShelves, ...cityShelves,
  { names: ["影音", "Media"], ids: ["cassette", "record", "headphones", "piano", "mic", "synth", "ticket", "film", "clapper", "frames", "camera", "aperture", "labGuitar", "labDrum", "labTrumpet", "labMask"] },
  { names: ["地图交通", "Maps & transit"], ids: ["train", "balloon", "sail", "lighthouse", "compass", "globe", "locator", "terrain", "peaks", "cloud", "whale", "mushroom"] },
  { names: ["阅读科学", "Knowledge"], ids: ["book", "library", "scroll", "slides", "chart", "magnifier", "telescope", "atom", "magnet", "flask", "microscope", "dna"] },
  { names: ["艺术设计", "Design"], ids: ["type", "nib", "penTool", "brush", "palette", "swatches", "halftone", "stamp", "butterfly", "leaf", "blossom", "citrus"] },
  { names: ["数字技术", "Digital"], ids: ["terminal", "code", "keyboard", "chip", "floppy", "network", "lock", "cursor", "browser", "dialogue", "stack", "block"] },
  { names: ["实用工具", "Tools"], ids: ["calendar", "hourglass", "calculator", "mail", "folder", "download", "exchange", "gears", "scissors", "ruler", "carton", "mockup"] },
  { names: ["桌游聚会", "Tabletop"], ids: ["dice", "chess", "labPuzzle", "labCards", "labDomino", "coffee", "company"] },
  { names: ["抽象几何", "Abstract"], ids: ["orbit", "echo", "motion", "wave", "sprint", "spark"] }
];

export const prints = shelves.flatMap(shelf => shelf.ids);

const aliases: Partial<Record<IllustrationId, string>> = {
  ...labAliases, ...wildAliases, ...cityAliases,
  cassette: "音乐 复古 music mixtape tape", record: "音乐 黑胶 music album", headphones: "音乐 声音 音频 music audio sound",
  piano: "钢琴 音乐 乐谱 sheet music", mic: "录音 播客 音频 podcast audio recording", synth: "音效 音频 audio sound",
  film: "视频 电影 movie video", clapper: "电影 视频 movie video", frames: "电影 视频 movie video",
  camera: "拍照 摄影 照片 photo", aperture: "摄影 照片 photo lens", train: "铁路 火车 railway",
  globe: "世界 地理 地图 map world", locator: "地图 地标 map location", terrain: "地图 地形 map",
  cloud: "天气 气象 weather", telescope: "天文 星空 astronomy", flask: "化学 chemistry", dna: "基因 生物 gene biology",
  microscope: "生物 科研 biology research", atom: "科学 科研 物理 physics research", chart: "统计 数据 data stats",
  book: "书 电子书 阅读 read ebook", library: "图书馆 阅读 read library", scroll: "古籍 阅读 read manuscript",
  nib: "钢笔 插画 draw", penTool: "矢量 钢笔 曲线 svg vector", type: "字体 排版 font typography",
  swatches: "配色 颜色 color colour", palette: "配色 颜色 color colour", brush: "绘画 paint draw",
  calendar: "时间 日程 日期 date time schedule", mail: "邮件 邮箱 email", magnifier: "搜索 检索 search",
  hourglass: "计时 时间 timer time", folder: "文件管理 网盘 file storage", calculator: "换算 数学 math",
  browser: "浏览器 猫咪 cat web", lock: "密码 安全 隐私 privacy security password", chip: "cpu 硬件 hardware",
  network: "拓扑 关系图 topology", cursor: "鼠标 光标 pointer mouse", keyboard: "打字 快捷键 typing hotkey",
  slides: "ppt 演示 模板 模版 presentation template", code: "开发 编程 coding programming", terminal: "命令行 编程 cli shell programming",
  gamepad: "游戏 游戏机 controller game", arcade: "游戏 街机 game", dice: "桌游 board game", chess: "桌游 board game"
};

function normalize(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").trim().toLowerCase();
}

const index = shelves.flatMap(({ ids, names }) => ids.map(id => {
  const labels = [id.replace(/^(lab|city|wild)/, ""), ...illustrationLabels[id]].map(normalize);
  const keywords = [...labels, ...names.map(normalize), aliases[id] ?? ""];
  return { id, labels, keywords };
}));

export function findPrints(term: string) {
  const query = normalize(term);
  const words = query.split(/\s+/);
  // Enter focuses the first match. A named print should beat a partial match
  // (e.g. “Rain” before “Train”, “Lock” before “Block”).
  return index.filter(({ keywords }) => words.every(word => keywords.some(name => name.includes(word))))
    .sort((a, b) => Number(b.labels.includes(query)) - Number(a.labels.includes(query)))
    .map(({ id }) => id);
}

export function relatedPrints(id: IllustrationId, limit = 4) {
  const group = shelves.find(shelf => shelf.ids.includes(id))!.ids;
  const index = group.indexOf(id);
  // Prefer the closest subjects; wrapping would pair the gamepad with People.
  return [...group].sort((a, b) =>
    Math.abs(group.indexOf(a) - index) - Math.abs(group.indexOf(b) - index)
  ).slice(0, limit);
}
