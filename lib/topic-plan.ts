import type { LinkRecord } from "./types";
import { isPlainCopy } from "./description-copy";
import { excerpt } from "./guide-writing";
import { needsLinkReview } from "./link-evidence";

export function topicCandidates(topic: string, links: LinkRecord[], matchesOnly = false) {
  const normalized = topic.toLowerCase();
  const words = normalized.match(/[a-z0-9+#]+|\p{Script=Han}+/gu) ?? [];
  const parts = new Set(words.flatMap(word => /\p{Script=Han}/u.test(word) && word.length > 2
    ? Array.from({length:word.length-1}, (_,i) => word.slice(i,i+2)) : [word]));
  return links.filter(link => !needsLinkReview(link)).map(link => {
    const text = [link.title,link.titleEn,link.description,link.descriptionEn].join(" ").toLowerCase();
    const score = (text.includes(normalized) ? 100 : 0) + [...parts].filter(part => part.length > 1 &&
      !/^(免费|在线|工具|网站|the|for|with|to|and)$/.test(part) && text.includes(part)).length;
    return { link, score };
  }).filter(item => !matchesOnly || item.score > 0).sort((a,b) => b.score - a.score).slice(0,48).map(({link}) => link);
}

export function topicPrompt(topic: string, candidates: LinkRecord[]) {
  return JSON.stringify({ topic, candidates: candidates.map((link,i) => ({
    position: i+1, name: excerpt(link.title,64), description: excerpt(link.description || link.descriptionEn,110)
  })) });
}

export function parsePlan(raw: string, length: number, en: boolean) {
  try {
    const single = raw.match(/^[^{}[\]]*(\{[^{}]*\})[^{}[\]]*$/u);
    const obj = JSON.parse(single?.[1] ?? raw);
    if (typeof obj?.direction !== "string" || !Array.isArray(obj.picks)) return;
    const direction = obj.direction.trim();
    const picks: unknown[] = obj.picks;
    if (!isPlainCopy(direction) || direction.length > (en ? 210 : 90) ||
      (en ? !/[a-z]/i.test(direction) || /\p{Script=Han}/u.test(direction) : !/\p{Script=Han}/u.test(direction)) ||
      picks.length > 4 || new Set(picks).size !== picks.length ||
      !picks.every(i => typeof i === "number" && Number.isInteger(i) && i > 0 && i <= length)) return;
    return { direction, picks: picks as number[] };
  } catch { return; }
}
