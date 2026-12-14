export const descriptionLimits = { zh: 32, en: 100, words: 16 } as const;
export const summaryLimits = {
  category: { zh: 44, en: 135, words: 21 },
  homepage: { zh: 84, en: 200, words: 32 }
} as const;
export const guideLimits = {
  title: { zh: 26, en: 90, words: 12, sentences: 1 },
  intro: { zh: 100, en: 340, words: 52, sentences: 3 },
  reason: { zh: 68, en: 220, words: 34, sentences: 2 }
} as const;
