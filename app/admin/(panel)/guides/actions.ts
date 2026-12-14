"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { discardGuideDraft, GuideError, guideSitePage, pickGuideSite, saveGuide, type Guide, type GuideIntent } from "@/lib/guides";
import { getLinkRecords } from "@/lib/repository";
import { generateGuideCopy, planTopic, type GuideResult } from "@/lib/description-model";
import { searchLabel } from "@/lib/traffic-events";
import { validGuideRequest, type GuideSource } from "@/lib/guide-copy";

export async function suggestTopic(topic: string, en: boolean) {
  if (!(await auth())?.user) return { ok: false, reason: "disabled" } as const;
  if (typeof topic !== "string" || topic.length > 48 || !searchLabel(topic)) return { ok: false, reason: "invalid" } as const;
  return planTopic(topic.trim(), await getLinkRecords(), en);
}

export async function suggestGuide(draft: GuideSource, targets: string[]): Promise<GuideResult> {
  if (!(await auth())?.user) return { ok: false, reason: "disabled" };
  if (!validGuideRequest(draft, targets)) return { ok: false, reason: "invalid" };
  if (!draft.items.length && ![draft.title, draft.titleEn, draft.intro, draft.introEn].some(text => text.trim())) {
    return { ok: false, reason: "insufficient" };
  }
  const links = new Map((await getLinkRecords()).map(site => [site.id, site]));
  const ordered = draft.items.flatMap(item => links.get(item.linkId) ?? []);
  if (ordered.length !== draft.items.length) return { ok: false, reason: "invalid" };
  return generateGuideCopy(draft, ordered, targets);
}

export async function findSites(query: string, exclude: string[] = [], page = 1) {
  if (!(await auth())?.user || typeof query !== "string" || query.length > 200 ||
      !Number.isSafeInteger(page) || page < 1 || !Array.isArray(exclude) || exclude.length > 60 ||
      exclude.some(id => typeof id !== "string" || id.length > 255)) return null;
  return guideSitePage(await getLinkRecords(), query, exclude, page);
}

export async function recoverSites(ids: string[]) {
  if (!(await auth())?.user || !Array.isArray(ids) || ids.length > 60 ||
      ids.some(id => typeof id !== "string" || id.length > 255)) return [];
  const chosen = new Set(ids);
  return (await getLinkRecords()).filter(site => chosen.has(site.id)).map(pickGuideSite);
}

export async function editGuide(input: Guide, intent: GuideIntent) {
  if (!(await auth())?.user) return { error: "unauthorized" } as const;
  try {
    const entry = await saveGuide(input, intent);
    revalidatePath("/admin/guides");
    revalidatePath("/admin");
    revalidatePath("/admin/seo");
    if (intent !== "draft") {
      for (const path of ["/", "/guides", "/guides/" + entry.draft.slug, "/sitemap.xml"]) revalidatePath(path);
    }
    return { entry } as const;
  } catch (error) {
    return { error: error instanceof GuideError ? error.message : "failed" } as const;
  }
}

export async function removeDraft(id: string, updatedAt: string) {
  if (!(await auth())?.user) return false;
  try {
    await discardGuideDraft(id, updatedAt);
    revalidatePath("/admin/guides");
    revalidatePath("/admin");
    return true;
  } catch {
    return false;
  }
}
