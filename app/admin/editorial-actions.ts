"use server";

import { auth } from "@/auth";
import type { AdminLocale } from "@/lib/admin-locale";
import { generateSummary } from "@/lib/description-model";
import { getStore } from "@/lib/repository";

type Input = {
  kind: "category" | "homepage";
  categoryId?: string;
  name: string;
  existing: string;
  locale: AdminLocale;
};

function excerpt(text: string, limit: number) {
  return text.slice(0, 2048).replace(/<[^>]*>|(?:https?:\/\/|www\.)\S+|\b[\w.-]+\.[a-z]{2,}\b\S*/gi, " ")
    .replace(/\s+/g, " ").trim().slice(0, limit);
}

function english(text: string) {
  if (/\p{Script=Han}/u.test(text)) return false;
  if (/[a-z]{2}/i.test(text)) return true;
}

export async function suggestEditorialAction(input: Input): Promise<Awaited<ReturnType<typeof generateSummary>>> {
  if (!(await auth())?.user) return { ok: false, reason: "disabled" };
  if (!input || !["category", "homepage"].includes(input.kind) || !["zh", "en"].includes(input.locale) ||
      typeof input.name !== "string" || input.name.length > 160 ||
      typeof input.existing !== "string" || input.existing.length > 2048 ||
      (input.categoryId !== undefined && (input.kind !== "category" || typeof input.categoryId !== "string" ||
        !input.categoryId.trim() || input.categoryId.length > 128))) return { ok: false, reason: "invalid" };

  const name = excerpt(input.name, 160);
  if (!name) return { ok: false, reason: "insufficient" };
  const existing = excerpt(input.existing, 480);
  const en = english(existing) ?? english(name) ?? input.locale === "en";
  let topics: string[] = [];
  if (input.kind === "homepage") {
    const { categories } = await getStore();
    topics = categories.slice(0, 20).map(category => excerpt(category.name, 60));
  } else if (input.categoryId) {
    const { categories, links } = await getStore();
    if (!categories.some(category => category.id === input.categoryId)) return { ok: false, reason: "invalid" };
    topics = links.filter(site => site.categoryId === input.categoryId).slice(0, 8).map(site => {
      const title = excerpt((en && site.titleEn) || site.title, 60);
      const purpose = excerpt((en && site.descriptionEn) || site.description || site.descriptionEn || "", 90);
      return [title, purpose].filter(Boolean).join(": ");
    });
  }
  return generateSummary(input.kind, name, existing, topics.filter(Boolean), en);
}
