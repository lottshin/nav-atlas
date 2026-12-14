import type { CategoryIconName } from "@/lib/category-icons";

export const iconGroups: { names: [string, string]; ids: CategoryIconName[] }[] = [
  { names: ["探索","Explore"], ids: ["search","compass","globe","grid","spark","rocket","star","home","map","pin","flag","shuffle"] },
  { names: ["知识","Knowledge"], ids: ["book","library","graduate","lab","atom","microscope","language","scroll","bookmark","note","pen","newspaper"] },
  { names: ["设计","Design"], ids: ["palette","layers","image","camera","brush","font","vector","crop","template","ruler","cube","bulb"] },
  { names: ["娱乐","Media"], ids: ["gamepad","dice","puzzle","film","ticket","clapper","tv","play","music","headphones","mic","radio"] },
  { names: ["技术","Tech"], ids: ["bot","chip","code","terminal","database","cloud","server","branch","api","bug","shield","lock"] },
  { names: ["效率","Work"], ids: ["tools","check","calendar","clock","calculator","briefcase","chart","folder","archive","download","link","mail"] },
  { names: ["社交","Social"], ids: ["chat","users","user","send","heart","bell","phone","rss","store","card","wallet","bag"] },
  { names: ["生活","Life"], ids: ["coffee","food","plane","mountain","leaf","pet","health","sport","weather","car","tent","gift"] }
];

export const iconLabels: Record<CategoryIconName, [string, string, string]> = {
  search: ["搜索","Search","搜索 发现 检索 查找 search discovery"],
  compass: ["指南针","Compass","漫游 探索 导航 发现 wander explore navigation"],
  globe: ["地球","Globe","海外 全球 世界 国际 网站 web world international"],
  grid: ["网格","Grid","全部 通用 综合 其他 all collections"],
  spark: ["星光","Spark","星光 生成式 magic"],
  rocket: ["火箭","Rocket","发布 新品 发射 startup launch"],
  star: ["星标","Star","精选 推荐 收藏 推荐榜 favorites featured picks"],
  home: ["首页","Home","首页 主页 个人站 homepage"],
  map: ["地图","Map","地图 路线 地理 maps routes"],
  pin: ["定位","Pin","位置 本地 周边 location local"],
  flag: ["旗帜","Flag","标记 里程碑 milestone"],
  shuffle: ["随机","Shuffle","随机 随便 惊喜 趣味 random surprise"],
  book: ["书籍","Book","书籍 读书 阅读 电子书 图书 books ebooks reading"],
  library: ["书架","Library","书库 书源 图书馆 书籍 档案 library archive"],
  graduate: ["学位帽","Graduation","学习 教育 课程 学校 培训 learning course education study"],
  lab: ["烧瓶","Flask","实验 化学 实验室 chemistry lab"],
  atom: ["原子","Atom","科学 物理 science physics"],
  microscope: ["显微镜","Microscope","学术 论文 研究 科研 文献 期刊 academic research papers scholar"],
  language: ["翻译","Language","语言 翻译 外语 英语 词典 translate dictionary"],
  scroll: ["卷轴","Scroll","古籍 历史 典藏 history manuscripts"],
  bookmark: ["书签","Bookmark","收藏夹 稍后读 bookmarks"],
  note: ["笔记","Note","笔记 文档 记录 论文 写作 notes docs"],
  pen: ["钢笔","Pen","写作 笔记 博客 writing blog"],
  newspaper: ["报纸","News","资讯 新闻 媒体 报刊 news articles"],
  palette: ["调色盘","Palette","设计 配色 色彩 颜色 设计灵感 design color colour"],
  layers: ["图层","Layers","素材 资源 设计 assets resources"],
  image: ["图片","Image","图片 素材 壁纸 插画 图库 images wallpaper illustration"],
  camera: ["相机","Camera","摄影 照片 图片 拍照 photos photography"],
  brush: ["画笔","Brush","绘画 创作 插画 画图 艺术 art drawing creative"],
  font: ["字体","Type","字体 排版 文字 typography fonts"],
  vector: ["矢量","Vector","矢量 图标 贝塞尔 svg icon"],
  crop: ["裁切","Crop","裁剪 截图 修图 screenshot resize"],
  template: ["模板","Layout","模板 模版 幻灯片 演示 排版 ppt slides presentation template"],
  ruler: ["尺子","Ruler","测量 尺寸 比例 measure size"],
  cube: ["立方体","Cube","建模 三维 模型 渲染 3d render"],
  bulb: ["灯泡","Idea","灵感 创意 点子 想法 inspiration ideas"],
  gamepad: ["手柄","Gamepad","游戏 独立游戏 电竞 主机 街机 game gaming arcade"],
  dice: ["骰子","Dice","桌游 游戏 随机 board game"],
  puzzle: ["拼图","Puzzle","益智 插件 拼图 游戏 puzzles plugin"],
  film: ["胶片","Film","影视 电影 影音 视频 影片 movie cinema video"],
  ticket: ["票券","Ticket","票务 电影 演出 门票 tickets"],
  clapper: ["场记板","Clapper","剪辑 视频 制片 电影 editing video movie"],
  tv: ["电视","TV","追剧 电视剧 动漫 直播 anime series stream"],
  play: ["播放","Play","视频 播放 影音 video media"],
  music: ["音符","Music","音乐 音频 乐谱 歌曲 audio songs"],
  headphones: ["耳机","Headset","听歌 音效 音乐 音频 headphones audio sound"],
  mic: ["话筒","Mic","播客 录音 麦克风 podcast recording microphone"],
  radio: ["电台","Radio","广播 直播 播客 broadcast podcast"],
  bot: ["机器人","Robot","AI工具 人工智能 大模型 智能体 机器学习 ai llm agent chatbot"],
  chip: ["芯片","Chip","芯片 硬件 数码 cpu gpu hardware"],
  code: ["代码","Code","开发工具 开发 编程 程序 前端 后端 developer development programming coding"],
  terminal: ["终端","Terminal","命令行 终端 开发 cli shell"],
  database: ["数据库","Database","数据库 数据集 数据 sql data"],
  cloud: ["云端","Cloud","云盘 网盘 云服务 存储 storage drive"],
  server: ["服务器","Server","主机 运维 部署 服务器 vps hosting deploy"],
  branch: ["分支","Branch","开源 版本控制 代码仓库 git github open source"],
  api: ["接口","API","接口 服务 集成 api integration"],
  bug: ["调试","Bug","测试 调试 问题 testing debug"],
  shield: ["盾牌","Shield","安全 防护 隐私 security privacy"],
  lock: ["锁","Lock","密码 隐私 加密 password privacy encryption"],
  tools: ["扳手","Tools","工具 实用 工具箱 在线工具 utilities toolbox"],
  check: ["勾选","Check","效率 协作 待办 清单 任务 productivity todo tasks"],
  calendar: ["日历","Calendar","日历 日程 计划 schedule agenda"],
  clock: ["时钟","Clock","时间 番茄钟 计时 time timer"],
  calculator: ["计算器","Calculator","计算 换算 数学 math conversion"],
  briefcase: ["公文包","Work","办公 职场 工作 求职 office jobs career"],
  chart: ["图表","Chart","数据 统计 分析 可视化 报表 analytics data"],
  folder: ["文件夹","Folder","文件 文档 资料 资源 files docs"],
  archive: ["归档","Archive","存档 备份 压缩 资料 backup"],
  download: ["下载","Download","下载 资源 保存 download resources"],
  link: ["链接","Link","网址 友链 短链 网站 links url"],
  mail: ["信封","Mail","邮件 邮箱 通讯 email newsletter"],
  chat: ["对话","Chat","聊天 交流 论坛 对话 forum message"],
  users: ["群组","People","社区 社交 社群 团队 协作 community social team"],
  user: ["个人","Profile","个人 博客 账号 简历 personal portfolio"],
  send: ["纸飞机","Send","分享 发送 通信 telegram share"],
  heart: ["爱心","Heart","喜爱 生活 公益 favorite love"],
  bell: ["铃铛","Bell","通知 提醒 alert notifications"],
  phone: ["手机","Phone","手机 应用 移动 app mobile"],
  rss: ["订阅","RSS","订阅 聚合 博客 feed blogs"],
  store: ["店铺","Store","商业 电商 商店 shop ecommerce"],
  card: ["银行卡","Card","支付 金融 银行 payment banking"],
  wallet: ["钱包","Wallet","理财 财务 财经 记账 finance money"],
  bag: ["购物袋","Bag","购物 消费 商城 shopping"],
  coffee: ["咖啡","Coffee","咖啡 饮品 休闲 drink"],
  food: ["餐具","Food","美食 食谱 菜谱 烹饪 cooking recipe"],
  plane: ["飞机","Plane","旅行 旅游 航班 出行 travel flight"],
  mountain: ["山峰","Peaks","自然 风景 登山 户外 nature hiking"],
  leaf: ["叶子","Leaf","植物 环保 绿色 园艺 plants garden"],
  pet: ["爪印","Paw","动物 萌宠 宠物 小猫 猫 狗 pets cats dogs"],
  health: ["健康","Health","医疗 健康 医学 医药 medical medicine"],
  sport: ["哑铃","Fitness","运动 体育 健身 锻炼 sports workout"],
  weather: ["天气","Weather","气象 天气 气候 climate"],
  car: ["汽车","Car","汽车 交通 驾驶 出行 transport driving"],
  tent: ["帐篷","Tent","露营 户外 camping outdoors"],
  gift: ["礼物","Gift","礼物 福利 免费 惊喜 gifts free"]
};

const normalize = (text: string) => text.normalize("NFKC").toLowerCase().trim();
const entries = iconGroups.flatMap(({ names, ids }) => ids.map(id => ({
  id, terms: [id, ...iconLabels[id].join(" ").split(" ")].map(normalize), group: names.map(normalize)
})));

export function searchIcons(query: string) {
  const terms = normalize(query).split(/\s+/);
  return entries.filter(({ terms: labels, group }) =>
    terms.every(word => labels.some(term => term.startsWith(word) || (word.length > 2 && term.includes(word))) || group.includes(word))
  ).map(item => item.id);
}

export function recommendIcon(name: string): CategoryIconName {
  const text = normalize(name);
  let best: CategoryIconName = "grid";
  let score = 0;
  for (const { id, terms } of entries) {
    for (const term of terms) {
      if (term === text) return id;
      const index = text.indexOf(term);
      if (index < 0) continue;
      if (/^[a-z]+$/.test(term) && (/[a-z]/.test(text[index-1] ?? "") || /[a-z]/.test(text[index+term.length] ?? ""))) continue;
      const value = (index === 0 ? 20 : 0) + term.length;
      if (value > score) { best = id; score = value; }
    }
  }
  return best;
}
