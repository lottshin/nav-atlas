"use server";

import { auth } from "@/auth";
import { generateDescription, type DescriptionError } from "@/lib/description-model";
import { getStorageMode } from "@/lib/env";
import { suggestIntake, type IntakeDraft } from "@/lib/intake";
import { normalizeWebsiteUrl } from "@/lib/link-editor";
import { previewWebsiteMetadata } from "@/lib/metadata";
import { prisma } from "@/lib/prisma";
import { getStore } from "@/lib/repository";
import { UnsafeRemoteUrlError } from "@/lib/ssrf-guard";
import { getDomain } from "@/lib/utils";

type PageIssue = "network" | "blocked" | "timeout" | "empty";

export type IntakeResult =
  | { status: "unauthorized" | "invalid" }
  | { status: "duplicate"; title: string }
  | { status: "ready" | "partial"; draft: IntakeDraft; pageIssue?: PageIssue; model?: "generated" | "unavailable"; reason?: DescriptionError };

export async function prepareWebsite(raw: string, currentId?: string, hints?: {
  title: string; description: string;
}): Promise<IntakeResult> {
  if (!(await auth())?.user) return { status: "unauthorized" };
  const url = typeof raw === "string" ? normalizeWebsiteUrl(raw) : "";
  if (!url) return { status: "invalid" };

  const { categories, links } = getStorageMode() === "database"
    ? await Promise.all([
        prisma.category.findMany({ select: { id: true, slug: true, name: true } }),
        prisma.link.findMany({
          where: { normalizedDomain: { in: [getDomain(url), ""] } },
          select: { id: true, url: true, title: true }
        })
      ]).then(([categories, links]) => ({ categories, links }))
    : await getStore();
  const duplicate = links.find(link => link.id !== currentId && normalizeWebsiteUrl(link.url) === url);
  if (duplicate) return { status: "duplicate", title: duplicate.title || getDomain(url) };

  let pageIssue: PageIssue | undefined;
  const meta = await previewWebsiteMetadata(url).catch((error: unknown) => {
    pageIssue = error instanceof UnsafeRemoteUrlError && error.reason !== "dns" ? "blocked"
      : error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name) ? "timeout" : "network";
    return null;
  });
  const draft = suggestIntake(url, meta, categories);
  const hint = typeof hints?.title === "string" ? hints.title.trim() : "";
  const title = hint && hint.toLowerCase() !== getDomain(url) ? hint : draft.title;
  const purpose = typeof hints?.description === "string" ? hints.description.trim() : "";
  const pageTitle = meta?.title?.toLowerCase() === getDomain(url) ? null : meta?.title;
  if (!pageTitle && !draft.title && !meta?.description) pageIssue ??= "empty";
  if (pageIssue && !title && !purpose) return { status: "partial", pageIssue, draft };

  const generated = await generateDescription({
    url, title, pageTitle,
    description: meta?.description || purpose,
    categories
  });
  if (generated.ok) {
    return {
      status: "ready", model: "generated",
      draft: {
        ...draft, description: generated.description, descriptionEn: generated.descriptionEn,
        categoryId: generated.categoryId || draft.categoryId
      }
    };
  }
  return {
    status: pageIssue ? "partial" : "ready", draft, pageIssue,
    ...(generated.reason !== "disabled" && { model: "unavailable" as const, reason: generated.reason })
  };
}
