"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { discardGuideDraft, GuideError, pickGuideSite, saveGuide, type Guide, type GuideIntent } from "@/lib/guides";
import { getLinkRecords } from "@/lib/repository";

export async function findSites(query: string) {
  if (!(await auth())?.user || typeof query !== "string" || query.length > 200) return [];
  const term = query.toLowerCase().trim();
  return (await getLinkRecords())
    .filter(site => !term || [site.title, site.url, site.titleEn, site.description, site.descriptionEn]
      .some(field => field?.toLowerCase().includes(term)))
    .slice(0, 25).map(pickGuideSite);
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
