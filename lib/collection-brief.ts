// Editorial checks, not assertions that an external site has these features.
const checks: [RegExp, string, string][] = [
  [/字体|font|typeface/i, "先找能用自定义文字预览字体的站点，核对中文覆盖和授权说明。", "Look for custom text previews. Check glyph coverage and the actual license."],
  [/音效|音乐|声效|sfx|sound|audio|music/i, "优先找能试听、按场景筛选的声音库，逐条核对下载格式和使用授权。", "Prioritize sound libraries with previews and scene filters. Check file formats and usage rights."],
  [/模板|模版|幻灯|演示|ppt|slides?|template/i, "找能下载可编辑源文件的模板库，实测导出时有没有水印或字体替换。", "Find editable templates. Test an export for watermarks and font substitutions."],
  [/书籍|阅读|电子书|图书|ebook|books?|library/i, "优先找公共领域或开放授权书库，核对语言筛选、在线阅读和下载格式。", "Look for public-domain or open collections with language filters, a reader and download formats."],
  [/配色|调色|色板|colou?r|palette/i, "找能提取主色、检查对比度或导出色值的工具，用同一张图比较结果。", "Compare palette extraction, contrast checks and color export using one image."],
  [/图片|插画|图标|照片|素材|illustration|icon|photo|image/i, "优先看能按用途和格式筛选的图库，核对原图尺寸和署名要求。", "Check asset filters, original sizes and attribution requirements."],
  [/压缩|转换|转换器|convert|compress|pdf/i, "用同一个样本实测输入大小限制、处理位置和导出质量。", "Use one sample to compare input limits, processing location and output quality."],
  [/游戏|game|pixel/i, "先区分试玩、开发和素材需求，再核对支持平台、输入方式和使用限制。", "Separate play, development and asset needs. Verify platforms, controls and usage limits."]
];

export function collectionBrief(term: string, en: boolean) {
  const match = checks.find(([pattern]) => pattern.test(term));
  return match ? match[en ? 2 : 1] : en ? "Try a site that completes the task from start to finish. Check sign-in and export limits." :
    "优先试用能直接完成这项任务的网站，核对是否要求注册、能否拿到可用结果。";
}
