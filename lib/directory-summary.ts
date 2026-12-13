const shortCopy = new Map([
  ["俄罗斯最大的搜索引擎和互联网科技巨头，可以搜索一些意想不到的东西", "以图搜图，找原图和相似图片。"],
  ["影片评分、清单和观影记录社区。", "写观影记录，翻朋友的片单。"],
  ["文档、任务、知识库和项目组织工具。", "把笔记、表格和项目整理到同一个工作区。"],
  ["面向视频与视觉创作的生成式 AI 工具。", "用一张静帧生成一段视频。"]
]);

export function summaryFor(description: string) {
  return shortCopy.get(description) ?? description;
}
