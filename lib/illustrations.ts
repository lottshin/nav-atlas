import { labLabels, labRules } from "./lab-catalog";
import { wildLabels, wildRules } from "./wild-catalog";
import { cityLabels, cityRules } from "./city-catalog";

/** Stable IDs kept in saved sites and backups. */
export const illustrationLabels = {
  book: ["翻页", "Pages"],
  library: ["书架", "Bookshelf"],
  scroll: ["卷轴", "Scroll"],
  slides: ["幻灯片", "Slides"],
  chart: ["图表", "Chart"],
  mockup: ["线框", "Wireframe"],
  browser: ["猫咪窗口", "Cat window"],
  code: ["代码", "Code"],
  dialogue: ["对话", "Chat"],
  globe: ["地球", "Globe"],
  locator: ["定位", "Pin"],
  terrain: ["等高线", "Contour"],
  peaks: ["山峰", "Peaks"],
  atom: ["原子", "Atom"],
  gears: ["齿轮", "Gears"],
  hourglass: ["沙漏", "Hourglass"],
  carton: ["纸盒", "Box"],
  block: ["立方体", "Cube"],
  stack: ["图层", "Layers"],
  exchange: ["转换", "Convert"],
  download: ["下载", "Download"],
  film: ["胶片", "Film"],
  frames: ["播放", "Play"],
  clapper: ["场记板", "Clapper"],
  synth: ["波形", "Synth"],
  record: ["唱片", "Vinyl"],
  arcade: ["摇杆", "Joystick"],
  nib: ["笔尖", "Nib"],
  aperture: ["光圈", "Aperture"],
  palette: ["调色板", "Palette"],
  swatches: ["色卡", "Swatches"],
  blossom: ["花朵", "Bloom"],
  leaf: ["叶子", "Leaf"],
  citrus: ["柑橘", "Citrus"],
  company: ["人像", "People"],
  spark: ["星芒", "Stars"],
  orbit: ["轨道", "Orbit"],
  sprint: ["速线", "Speed"],
  wave: ["波浪", "Wave"],
  echo: ["回声", "Echo"],
  motion: ["螺旋", "Coil"],
  cassette: ["磁带", "Cassette"],
  headphones: ["耳机", "Headphones"],
  mic: ["麦克风", "Microphone"],
  piano: ["琴键", "Piano"],
  camera: ["相机", "Camera"],
  ticket: ["票根", "Ticket"],
  gamepad: ["手柄", "Gamepad"],
  dice: ["骰子", "Dice"],
  chess: ["棋子", "Chess"],
  type: ["活字", "Type"],
  penTool: ["贝塞尔", "Bézier"],
  brush: ["画笔", "Brush"],
  ruler: ["三角尺", "Set square"],
  stamp: ["邮票", "Stamp"],
  scissors: ["剪刀", "Scissors"],
  halftone: ["网点", "Halftone"],
  telescope: ["望远镜", "Telescope"],
  microscope: ["显微镜", "Microscope"],
  flask: ["烧瓶", "Flask"],
  dna: ["双螺旋", "DNA"],
  magnet: ["磁铁", "Magnet"],
  compass: ["指南针", "Compass"],
  lighthouse: ["灯塔", "Lighthouse"],
  balloon: ["热气球", "Balloon"],
  sail: ["帆船", "Sailboat"],
  train: ["列车", "Train"],
  cloud: ["云雨", "Rain"],
  mushroom: ["蘑菇", "Mushroom"],
  butterfly: ["蝴蝶", "Butterfly"],
  whale: ["鲸", "Whale"],
  coffee: ["咖啡", "Coffee"],
  terminal: ["终端", "Terminal"],
  chip: ["芯片", "Processor"],
  floppy: ["软盘", "Floppy disk"],
  keyboard: ["键盘", "Keyboard"],
  network: ["网络节点", "Network"],
  lock: ["锁", "Lock"],
  cursor: ["指针", "Cursor"],
  calculator: ["计算器", "Calculator"],
  calendar: ["日历", "Calendar"],
  folder: ["文件夹", "Folder"],
  mail: ["信封", "Envelope"],
  magnifier: ["放大镜", "Magnifier"],
  ...labLabels, ...wildLabels, ...cityLabels
} as const;

export type IllustrationId = keyof typeof illustrationLabels;

export function isIllustrationId(value: string): value is IllustrationId {
  return Object.hasOwn(illustrationLabels, value);
}

type Subject = {
  url: string;
  title: string;
  category: string;
  description?: string | null;
  illustration?: string | null;
};

type Rule = readonly [RegExp, IllustrationId, ...IllustrationId[]];

// Original collection: preserve the exact composition and timing on both languages.
const originals: Rule[] = [
  [/letterboxd/i, "film"],
  [/runway/i, "motion"],
  [/zhongguose|中国色/i, "blossom"],
  [/\bnotion\b/i, "book"],
  [/yandex/i, "globe"],
  [/\bvercel\b(?!\.app\b)/i, "peaks"],
  [/pexels/i, "aperture"],
  [/^linear$|\blinear\.app\b/i, "sprint"],
  [/similarsites/i, "echo"],
  [/douban|豆瓣/i, "frames"],
  [/mozilla|\bmdn\b/i, "code"],
  [/color ?hunt/i, "swatches"],
  [/chatgpt|openai/i, "dialogue"],
  [/stack ?overflow/i, "stack"],
  [/dribbble/i, "orbit"],
  [/behance/i, "block"],
  [/meow ?vps/i, "locator"],
  [/anna.?s[ -]archive/i, "library"],
  [/sci-hub/i, "atom"],
  [/free ?illustrations/i, "spark"],
  [/mockup/i, "mockup"],
  [/grabient/i, "wave"],
  [/humaaans/i, "company"],
  [/storyset/i, "leaf"],
  [/undraw/i, "nib"],
  [/kukutool/i, "download"],
  [/themoviedb|\bTMDb\b/i, "clapper"],
  [/foodiesfeed/i, "citrus"],
  [/colorhub/i, "palette"]
];

// Match concrete activities before broad categories. A map generator belongs
// to Creation, but its picture should still be a map.
const activities: Rule[] = [
  ...labRules, ...wildRules, ...cityRules,
  [/棋谱|象棋|国际象棋|chess/i, "chess"],
  [/骰子|桌游|board ?games?|dice\b/i, "dice"],
  [/手柄|主机游戏|gamepad|console games?/i, "gamepad"],
  [/底片|胶卷|相机|camera/i, "camera"],
  [/票务|订票|票根|ticket/i, "ticket"],
  [/钢琴|琴键|乐谱|piano|sheet music/i, "piano"],
  [/播客|录音|麦克风|podcast|microphone/i, "mic"],
  [/磁带|cassette|mixtape/i, "cassette"],
  [/耳机|白噪音|环境音|headphones?|ambient sound|white noise/i, "headphones"],
  [/字体|字形|排版|活字|font|typograph/i, "type"],
  [/矢量|贝塞尔|钢笔工具|vector|b[ée]zier|svg\b/i, "penTool"],
  [/手绘|画笔|绘画|brush|paint(ing)?\b/i, "brush"],
  [/尺子|测量|量角器|ruler|measurements?/i, "ruler"],
  [/邮票|明信片|postcard|postage/i, "stamp"],
  [/裁剪|剪纸|抠图|\bcrop(?:ping)?\b|cutout/i, "scissors"],
  [/半调|网点|抖色|halftone|dither/i, "halftone"],
  [/天文|星空|星系|astronom|telescope|galax(?:y|ies)/i, "telescope"],
  [/显微|微生物|microscop|microbiol/i, "microscope"],
  [/化学|元素周期表|chemistry|periodic table/i, "flask"],
  [/基因|遗传|双螺旋|\bdna\b|genetic|genome/i, "dna"],
  [/磁场|电磁|磁铁|magnet/i, "magnet"],
  [/罗盘|指南针|定向越野|compass|orienteering/i, "compass"],
  [/灯塔|海岸|lighthouse|coastline/i, "lighthouse"],
  [/热气球|balloon/i, "balloon"],
  [/航海|帆船|船舶|sail(?:ing|boat)|maritime/i, "sail"],
  [/铁路|列车|火车|轨道交通|railway|railroad|\btrains?\b/i, "train"],
  [/天气|降雨|气象|weather|rainfall/i, "cloud"],
  [/蘑菇|真菌|mushroom|fungi/i, "mushroom"],
  [/昆虫|蝴蝶|butterfl(?:y|ies)|insect/i, "butterfly"],
  [/鲸|海洋|ocean|whales?/i, "whale"],
  [/咖啡|coffee|espresso/i, "coffee"],
  [/终端|命令行|terminal|\b(?:cli|shell|bash|zsh)\b/i, "terminal"],
  [/芯片|处理器|硬件|processor|hardware|\b[gc]pu\b/i, "chip"],
  [/软盘|复古软件|floppy|abandonware/i, "floppy"],
  [/键盘|快捷键|打字|keyboard|\btyping|hotkeys?/i, "keyboard"],
  [/网络拓扑|网络节点|关系图|拓扑图|network|topology/i, "network"],
  [/密码|隐私|加密|密码学|privacy|password|encryption/i, "lock"],
  [/光标|鼠标|指针|cursor|pointer/i, "cursor"],
  [/计算器|换算|calculator/i, "calculator"],
  [/日历|日程|排期|calendar|schedule/i, "calendar"],
  [/文件管理|文件夹|网盘|folder|file manager/i, "folder"],
  [/邮件|邮箱|通讯订阅|e?mail\b|newsletter/i, "mail"],
  [/搜索引擎|站内搜索|检索|search engine|site search/i, "magnifier"],
  [/书格|shuge|古籍|古书|手稿|manuscript/i, "scroll"],
  [/gutenberg|古登堡|电子书|读书|阅读|\b(?:epub|ebooks?)\b/i, "book"],
  [/showeet|infographic|信息图|图表|charts?/i, "chart"],
  [/slides?|演示文稿|幻灯片|\bpptx?\b|presentation/i, "slides"],
  [/polyhaven|hdris?|3d|建模|模型|材质/i, "block"],
  [/artofthetitle|片头|分镜|storyboard/i, "clapper"],
  [/mapgen|地形|地貌|terrain|topograph/i, "terrain"],
  [/制霸|地图|旅行|足迹|地理|\bmaps?\b|travel|magiconch\.com\/china-ex/i, "locator"],
  [/templatemaker|纸盒|包装|packaging|papercraft/i, "carton"],
  [/vert\.sh|格式转换|转码|转档|convert|transcod/i, "exchange"],
  [/mechanical[- ]watch|机械|齿轮|gearbox/i, "gears"],
  [/synth|合成器|音频|声效|音效|声音|audio/i, "synth"],
  [/cameronsworld|geocities|个人主页|旧网页/i, "browser"],
  [/音乐|唱片|电台|music|vinyl|radio/i, "record"],
  [/颜色|配色|渐变|色彩|colou?r|gradient|palette/i, "palette", "swatches", "wave"],
  [/照片|摄影|photo/i, "aperture"],
  [/论文|期刊|文献|citation|scholar|journal/i, "atom", "library"],
  [/影视|电影|视频|movie|film|video/i, "film", "frames", "clapper"],
  [/像素画|书法|drawing|pixel art/i, "nib"],
  [/街机|arcade/i, "arcade"],
  [/游戏|games?/i, "arcade", "gamepad"],
  [/编程|前端|代码|developer|programming|\b(?:code|css|javascript)\b/i, "code"],
  [/下载|download/i, "download"]
];

const categories: Rule[] = [
  [/漫游|探索|explore|wander/i, "globe", "compass", "balloon", "locator", "terrain"],
  [/书库|图书|书籍|library|books/i, "book", "library", "scroll"],
  [/学术|研究|research|academic/i, "atom", "chart", "library", "microscope"],
  [/学习|知识|education|learning|knowledge/i, "book", "gears", "atom", "nib"],
  [/灵感|设计|inspiration|design/i, "blossom", "spark", "wave", "aperture", "swatches"],
  [/素材|assets?|resources?/i, "block", "stack", "spark", "aperture"],
  [/模板|模版|templates?/i, "slides", "mockup", "chart"],
  [/创作|creation|create/i, "nib", "palette", "synth", "motion"],
  [/开发|编程|develop|coding/i, "code", "terminal", "chip", "keyboard", "stack"],
  [/影音|影视|娱乐|media|video|entertainment/i, "film", "frames", "clapper", "record"],
  [/游戏|arcade|games?/i, "arcade", "gamepad", "labCartridge", "labHandheld", "dice"],
  [/搜索|search/i, "globe", "magnifier", "echo"],
  [/人工智能|\bai\b/i, "labBot", "labNeural", "dialogue", "labVision"],
  [/效率|协作|productivity/i, "calendar", "company", "hourglass", "folder"],
  [/工具|utilit|tools?/i, "gears", "exchange", "hourglass", "download"],
  [/.*/, "echo", "wave", "spark", "orbit", "blossom", "sprint", "motion", "stack"]
];

function domainSeed(host: string) {
  let hash = 2166136261;
  for (const letter of host) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return hash >>> 0;
}

export function resolveIllustration({ url, title, category, description, illustration }: Subject) {
  if (illustration && isIllustrationId(illustration)) return { id: illustration, variant: 0 };

  let host = "", route = "";
  try {
    const parsed = new URL(url.includes("://") ? url : "https://" + url);
    host = parsed.hostname.replace(/^www\./, "");
    route = parsed.pathname;
  } catch { /* An incomplete address is normal in the site editor. */ }
  // A translated title may mention another product; the site's own host wins.
  const original = originals.find(([match]) => match.test(host))
    ?? originals.find(([match]) => match.test(title.trim()));
  if (original) return { id: original[1], variant: 0 };

  const variant = domainSeed(host || title);
  const rule = activities.find(([match]) => match.test(host + route))
    ?? activities.find(([match]) => match.test(title))
    ?? activities.find(([match]) => match.test(description ?? ""))
    ?? categories.find(([match]) => match.test(category))!;
  const [, ...options] = rule;
  // Drawings use the low bits for quantities (pages, layers, etc.).
  return { id: options[(variant >>> 6) % options.length], variant };
}
