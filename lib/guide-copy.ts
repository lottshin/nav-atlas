import type { Guide } from "./guides";

// Shared by the editor and server. Addresses, publication flags and site IDs
// are never writable targets. The model sees positions instead of database IDs.
export type GuideSource = Pick<Guide, "title" | "titleEn" | "intro" | "introEn" | "items">;
export type GuideWords = Record<string, string>;
export const guideBatchSize = 8;
const header = ["title", "titleEn", "intro", "introEn"] as const;

export function guideSource({ title, titleEn, intro, introEn, items }: GuideSource): GuideSource {
  return { title, titleEn, intro, introEn, items: items.map(({ linkId, reason, reasonEn }) => ({ linkId, reason, reasonEn })) };
}

export function guideWords(draft: GuideSource): GuideWords {
  const words: GuideWords = Object.fromEntries(header.map(key => [key, draft[key]]));
  draft.items.forEach(({ reason, reasonEn }, i) => {
    words["reason" + (i + 1)] = reason;
    words["reasonEn" + (i + 1)] = reasonEn;
  });
  return words;
}

export function applyWords(draft: GuideSource, words: GuideWords): GuideSource {
  return {
    title: words.title ?? draft.title, titleEn: words.titleEn ?? draft.titleEn,
    intro: words.intro ?? draft.intro, introEn: words.introEn ?? draft.introEn,
    items: draft.items.map((item, i) => ({
      ...item, reason: words["reason" + (i + 1)] ?? item.reason,
      reasonEn: words["reasonEn" + (i + 1)] ?? item.reasonEn
    }))
  };
}

export function validGuideRequest(draft: GuideSource, targets: string[]) {
  const text = (value: unknown, max: number) => typeof value === "string" && value.length <= max;
  if (!draft || !Array.isArray(draft.items) || draft.items.length > 60 ||
    !text(draft.title, 100) || !text(draft.titleEn, 160) || !text(draft.intro, 1200) || !text(draft.introEn, 1800) ||
    draft.items.some(row => !row || !text(row.linkId, 255) || !row.linkId.trim() || !text(row.reason, 500) || !text(row.reasonEn, 800)) ||
    new Set(draft.items.map(row => row.linkId)).size !== draft.items.length) return false;
  const allowed = guideWords(draft);
  return Array.isArray(targets) && targets.length > 0 && targets.length <= guideBatchSize &&
    new Set(targets).size === targets.length && targets.every(key => typeof key === "string" && Object.hasOwn(allowed, key));
}
