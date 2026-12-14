export const wildLabels = {
  wildOwl: ["猫头鹰", "Owl"],
  wildFox: ["狐狸", "Fox"],
  wildSnail: ["蜗牛", "Snail"],
  wildBee: ["蜜蜂", "Honeybee"],
  wildKoi: ["锦鲤", "Koi"],
  wildJelly: ["水母", "Jellyfish"],
  wildPenguin: ["企鹅", "Penguin"],
  wildCactus: ["仙人掌", "Cactus"],
  wildCone: ["松果", "Pine cone"],
  wildWheat: ["麦穗", "Wheat"],
  wildMoon: ["月相", "Moon phases"],
  wildComet: ["彗星", "Comet"],
  wildEclipse: ["日食", "Eclipse"],
  wildAstronaut: ["宇航员", "Astronaut"],
  wildGalaxy: ["星系", "Galaxy"],
  wildVolcano: ["火山", "Volcano"],
  wildDesert: ["沙丘", "Dunes"],
  wildFalls: ["瀑布", "Waterfall"],
  wildCrystal: ["晶簇", "Crystals"],
  wildTent: ["帐篷", "Tent"],
  wildFire: ["篝火", "Campfire"],
  wildPack: ["背包", "Backpack"],
  wildBike: ["自行车", "Bicycle"],
  wildCable: ["缆车", "Cable car"],
  wildCamper: ["房车", "Camper van"],
  wildKite: ["风筝", "Kite"],
  wildSki: ["滑雪", "Skis"],
  wildDive: ["潜水镜", "Dive mask"]
} as const;

export const wildShelves = [
  {
    names: ["动植物", "Wildlife"],
    ids: ["wildOwl", "wildFox", "wildSnail", "wildBee", "wildKoi", "wildJelly", "wildPenguin", "wildCactus", "wildCone", "wildWheat"]
  },
  {
    names: ["天文地理", "Earth & space"],
    ids: ["wildMoon", "wildComet", "wildEclipse", "wildAstronaut", "wildGalaxy", "wildVolcano", "wildDesert", "wildFalls", "wildCrystal"]
  },
  {
    names: ["户外旅行", "Outdoors"],
    ids: ["wildTent", "wildFire", "wildPack", "wildBike", "wildCable", "wildCamper", "wildKite", "wildSki", "wildDive"]
  }
] as const;

export const wildAliases = {
  wildOwl: "鸮 鸟类 观鸟 夜行动物 bird birdwatching nocturnal",
  wildFox: "赤狐 野生动物 森林 red fox forest wildlife",
  wildSnail: "软体动物 贝壳 螺旋 mollusk shell spiral",
  wildBee: "昆虫 蜂蜜 授粉 honey insects pollination",
  wildKoi: "鲤鱼 鱼类 水族 观赏鱼 carp fish aquarium",
  wildJelly: "海蜇 海洋 浮游生物 ocean marine plankton",
  wildPenguin: "南极 极地 海鸟 antarctic polar seabird",
  wildCactus: "多肉植物 盆栽 沙漠 succulent houseplant desert",
  wildCone: "松树 针叶林 种子 pinecone forest seed",
  wildWheat: "小麦 农业 庄稼 谷物 粮食 agriculture grain harvest",
  wildMoon: "月亮 月球 朔望 农历 lunar calendar crescent",
  wildComet: "流星雨 小行星 彗尾 meteor asteroid shooting star",
  wildEclipse: "日全食 日环食 日冕 太阳 solar corona",
  wildAstronaut: "太空人 航天员 宇航服 太空探索 spaceman spacesuit astronautics",
  wildGalaxy: "银河 星云 星空 深空 天文学 nebula milky way astronomy",
  wildVolcano: "火山口 熔岩 岩浆 地质 lava eruption geology",
  wildDesert: "沙漠 沙地 戈壁 日落 desert sand sunset",
  wildFalls: "溪流 溪谷 河流 水潭 cascades river creek",
  wildCrystal: "矿物 晶体 岩石 宝石 水晶 minerals quartz gemstones",
  wildTent: "户外 露营 营地 camping glamping campsite",
  wildFire: "火焰 营火 木柴 bonfire flame firewood",
  wildPack: "背包客 装备 徒步 登山 trekking hiking rucksack",
  wildBike: "单车 骑行 自行车道 bike cycling bicycle",
  wildCable: "索道 吊厢 雪山 高空 gondola ropeway tramway",
  wildCamper: "旅居车 露营车 自驾 公路旅行 motorhome road trip vanlife",
  wildKite: "纸鸢 放风筝 儿童 游戏 flying kites wind",
  wildSki: "滑雪板 雪杖 雪场 冰雪 skiing snow slopes",
  wildDive: "浮潜 潜水 海底面镜 海洋 diving snorkeling scuba"
} as const satisfies Record<keyof typeof wildLabels, string>;

export const wildRules = [
  [/猫头鹰|鸟类图鉴|观鸟|\b(?:owls?|birdwatching|birding|ebird|owl calls?)\b/i, "wildOwl"],
  [/赤狐|狐狸|野生动物图鉴|\b(?:red fox|foxes|wildlife guide)\b/i, "wildFox"],
  [/蜗牛|软体动物|\b(?:snails?|mollus[ck]s?)\b/i, "wildSnail"],
  [/蜜蜂|养蜂|授粉昆虫|\b(?:honeybees?|beekeeping|pollinators?)\b/i, "wildBee"],
  [/锦鲤|观赏鱼|水族箱|\b(?:koi|carps?|aquariums?)\b/i, "wildKoi"],
  [/水母|海洋生物图鉴|\b(?:jellyfish|marine life)\b/i, "wildJelly"],
  [/企鹅(?:科|属|图鉴|栖息地)|南极科考|\b(?:penguins|emperor penguin|antarctic wildlife)\b/i, "wildPenguin"],
  [/仙人掌|多肉植物|\b(?:cact(?:us|i)|succulents?)\b/i, "wildCactus"],
  [/松果|针叶树|松树|\b(?:pine ?cones?|pine trees?|conifers?)\b/i, "wildCone"],
  [/小麦|麦穗|谷物|粮食作物|\b(?:wheat|cereal crops?|grain harvest)\b/i, "wildWheat"],
  [/月相|月球|满月时间|\b(?:moon ?phases?|lunar calendar|full moon)\b/i, "wildMoon"],
  [/彗星|流星雨|小行星追踪|\b(?:comets?|meteor showers?|asteroid tracker)\b/i, "wildComet"],
  [/日[全环偏]食|日食(?![谱堂物])|日冕观测|\b(?:solar eclipse|solar corona)\b/i, "wildEclipse"],
  [/宇航员|航天员|载人航天|空间站|\b(?:astronauts?|space station|spacewalk)\b/i, "wildAstronaut"],
  [/银河系|星系|深空天体|星云图|\b(?:milky way|galaxies|spiral galaxy|deep sky|nebulae)\b/i, "wildGalaxy"],
  [/火山|岩浆|\b(?:volcano(?:es)?|volcanic|lava flows?)\b/i, "wildVolcano"],
  [/沙漠|沙丘|戈壁|\b(?:sand dunes?|sahara desert|desert landscapes?)\b/i, "wildDesert"],
  [/瀑布|\bwaterfalls?\b/i, "wildFalls"],
  [/矿物|晶簇|水晶石|宝石学|\b(?:mineralogy|gemstones?|quartz crystals?)\b/i, "wildCrystal"],
  [/营火|篝火|\b(?:campfires?|bonfires?)\b/i, "wildFire"],
  [/房车|露营车|公路旅行|\b(?:motorhomes?|camper ?vans?|vanlife|road trips?)\b/i, "wildCamper"],
  [/露营|帐篷|野营|\b(?:campsites?|campgrounds?|camping|glamping)\b/i, "wildTent"],
  [/背包客|徒步|登山装备|\b(?:backpacking|hiking|trekking)\b/i, "wildPack"],
  [/单车|自行车|骑行|\b(?:bicycles?|cycling|bik(?:ing|e trails?))\b/i, "wildBike"],
  [/索道|缆车|\b(?:ropeways?|cable cars?|gondola lift)\b/i, "wildCable"],
  [/风筝|纸鸢|\b(?:kite flying|fly a kite|kites)\b/i, "wildKite"],
  [/滑雪|\b(?:skiing|skis|ski resorts?)\b/i, "wildSki"],
  [/潜水|浮潜|\b(?:scuba|snorkell?ing|freediving|dive sites?)\b/i, "wildDive"]
] as const;
