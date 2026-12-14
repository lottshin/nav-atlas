export const cityLabels = {
  cityNoodles: ["拉面", "Ramen"],
  citySushi: ["寿司", "Sushi"],
  cityBread: ["法棍", "Baguettes"],
  cityWhisk: ["打蛋器", "Whisk"],
  cityPan: ["煎锅", "Skillet"],
  cityTeapot: ["茶壶", "Teapot"],
  cityBurger: ["汉堡", "Burger"],
  cityCherry: ["樱桃", "Cherries"],
  cityCake: ["蛋糕", "Cake"],
  cityCocktail: ["鸡尾酒", "Cocktail"],
  cityVolley: ["排球", "Volleyball"],
  cityBasketball: ["篮球", "Basketball"],
  cityTennis: ["网球", "Tennis"],
  citySwim: ["游泳", "Swimming"],
  citySkate: ["滑板", "Skateboard"],
  cityRunning: ["跑鞋", "Running shoe"],
  cityWeights: ["哑铃", "Dumbbell"],
  cityBadminton: ["羽毛球", "Badminton"],
  citySoccer: ["足球", "Football"],
  citySkyline: ["天际线", "Skyline"],
  cityBridge: ["吊桥", "Suspension bridge"],
  cityMuseum: ["博物馆", "Museum"],
  cityWheel: ["摩天轮", "Ferris wheel"],
  cityHouse: ["街屋", "Townhouses"],
  cityPagoda: ["宝塔", "Pagoda"],
  cityClock: ["钟楼", "Clock tower"],
  cityShop: ["店铺", "Shopfront"],
  cityWindmill: ["风车", "Windmill"]
} as const;

type CityId = keyof typeof cityLabels;

export const cityShelves = [
  { names: ["美食厨房", "Food & cooking"], ids: [
    "cityNoodles", "citySushi", "cityBread", "cityWhisk", "cityPan",
    "cityTeapot", "cityBurger", "cityCherry", "cityCake", "cityCocktail"
  ] },
  { names: ["运动健身", "Sport & fitness"], ids: [
    "cityVolley", "cityBasketball", "cityTennis", "citySwim", "citySkate",
    "cityRunning", "cityWeights", "cityBadminton", "citySoccer"
  ] },
  { names: ["城市建筑", "Cities & buildings"], ids: [
    "citySkyline", "cityBridge", "cityMuseum", "cityWheel", "cityHouse",
    "cityPagoda", "cityClock", "cityShop", "cityWindmill"
  ] }
] as const satisfies ReadonlyArray<{ names: [string, string]; ids: readonly CityId[] }>;

export const cityAliases = {
  cityNoodles: "面条 筷子 面馆 noodle bowl chopsticks",
  citySushi: "日料 握寿司 刺身 三文鱼 nigiri salmon sashimi",
  cityBread: "面包 小麦 烘焙 酸种 bread bakery sourdough wheat",
  cityWhisk: "搅拌 烘焙 厨具 baking pastry kitchen mixer",
  cityPan: "做饭 食谱 煎蛋 料理 cooking recipe fried egg pan",
  cityTeapot: "泡茶 茶叶 茶道 茶具 tea pot kettle oolong",
  cityBurger: "汉堡包 快餐 hamburger fast food",
  cityCherry: "水果 车厘子 cherry fruit",
  cityCake: "甜品 生日 点心 dessert birthday",
  cityCocktail: "调酒 酒吧 饮品 martini drink bar mixology",
  cityVolley: "沙滩排球 网前扣球 beach volley spike",
  cityBasketball: "投篮 篮筐 NBA hoops",
  cityTennis: "球拍 网坛 racket racquet court",
  citySwim: "泳池 蛙泳 自由泳 水上 swim pool freestyle",
  citySkate: "滑板车 极限运动 skate board deck",
  cityRunning: "跑步 马拉松 慢跑 sneaker jogging marathon",
  cityWeights: "力量训练 举重 健身房 杠铃 workout fitness gym weights",
  cityBadminton: "羽球 羽毛 shuttlecock racket",
  citySoccer: "世界杯 足球场 soccer world cup",
  citySkyline: "城市 高楼 摩天楼 urban skyscrapers cityscape",
  cityBridge: "桥梁 大桥 悬索桥 过江 高架 overpass crossing",
  cityMuseum: "美术馆 文物 展览 古典建筑 立柱 gallery exhibition colonnade",
  cityWheel: "游乐园 乐园 amusement theme park fairground",
  cityHouse: "房子 住宅 街景 街区 homes neighborhood houses street",
  cityPagoda: "寺庙 佛塔 古建 东亚 temple traditional architecture",
  cityClock: "时钟 报时 大本钟 time belfry bell tower",
  cityShop: "门店 商店 店面 街市 零售 store market storefront retail",
  cityWindmill: "磨坊 荷兰 风力 风能 wind power mill"
} as const satisfies Record<CityId, string>;

// Match the dish or discipline before wider terms such as recipes and fitness.
export const cityRules = [
  [/拉面|面条|面食|\b(?:ramen|udon|noodles?)\b/i, "cityNoodles"],
  [/寿司|刺身|\b(?:sushi|nigiri|sashimi)\b/i, "citySushi"],
  [/法棍|面包(?!屑|车)|酸种|\b(?:baguettes?|sourdough|bread recipes?)\b/i, "cityBread"],
  [/茶艺|茶道|泡茶|茶叶|茶壶|\b(?:teapots?|loose.leaf tea|tea ceremony|oolong)\b/i, "cityTeapot"],
  [/汉堡包|汉堡店|\b(?:hamburgers?|burgers?)\b/i, "cityBurger"],
  [/车厘子|樱桃采摘|水果图鉴|\b(?:cherries|cherry picking|fruit guide)\b/i, "cityCherry"],
  [/蛋糕|甜品|甜点|\b(?:cakes?|desserts?|patisserie)\b/i, "cityCake"],
  [/鸡尾酒|调酒|\b(?:cocktails?|mixology|martinis?)\b/i, "cityCocktail"],
  [/打蛋器|烘焙|\b(?:baking|pastry recipes?|whisks?)\b/i, "cityWhisk"],
  [/煎锅|菜谱|食谱|烹饪|下厨房|\b(?:skillets?|recipes?|cooking|cookbooks?)\b/i, "cityPan"],
  [/排球|\b(?:volleyball|beach volley)\b/i, "cityVolley"],
  [/篮球|投篮|\b(?:basketball|nba|wnba)\b/i, "cityBasketball"],
  [/网球|\btennis\b/i, "cityTennis"],
  [/游泳|泳池|蛙泳|自由泳|\b(?:swimming|swim training|freestyle swim)\b/i, "citySwim"],
  [/滑板(?!车)|\bskateboard(?:s|ing)?\b/i, "citySkate"],
  [/跑鞋|慢跑|跑步|马拉松|\b(?:jogging|marathons?|running (?:shoes?|routes?|training|club|pace))\b/i, "cityRunning"],
  [/羽毛球|羽球|\b(?:badminton|shuttlecocks?)\b/i, "cityBadminton"],
  [/足球|\b(?:soccer|fifa|uefa|premier league)\b/i, "citySoccer"],
  [/哑铃|举重|健身|力量训练|\b(?:dumbbells?|weightlifting|strength training|workouts?|fitness)\b/i, "cityWeights"],
  [/悬索桥|大桥|吊桥|桥梁工程|\b(?:suspension bridge|bridge engineering|viaducts?)\b/i, "cityBridge"],
  [/博物馆|美术馆|文物展|\b(?:museums?|art galleries|art gallery)\b/i, "cityMuseum"],
  [/摩天轮|游乐园|\b(?:ferris wheel|theme park|amusement park)\b/i, "cityWheel"],
  [/街屋|街景|住宅|民居|\b(?:townhouses?|street view|residential architecture)\b/i, "cityHouse"],
  [/佛塔|寺庙|古塔|古建筑|\b(?:pagodas?|buddhist temples?)\b/i, "cityPagoda"],
  [/钟楼|大本钟|\b(?:clock towers?|big ben|belfry)\b/i, "cityClock"],
  [/门店|实体店|街边小店|商铺|\b(?:shopfronts?|store locator|high street shops?)\b/i, "cityShop"],
  [/风车|风力发电|\b(?:windmills?|wind power)\b/i, "cityWindmill"],
  [/天际线|摩天楼|摩天大楼|城市规划|城市建筑|\b(?:skyscrapers?|urban planning|cityscape|city skyline)\b/i, "citySkyline"]
] as const satisfies ReadonlyArray<readonly [RegExp, CityId]>;
