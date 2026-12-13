"use server";

import { auth } from "@/auth";
import { getStorageMode } from "@/lib/env";
import { suggestIntake, type IntakeDraft } from "@/lib/intake";
import { normalizeWebsiteUrl } from "@/lib/link-editor";
import { previewWebsiteMetadata } from "@/lib/metadata";
import { prisma } from "@/lib/prisma";
import { getStore } from "@/lib/repository";
import { getDomain } from "@/lib/utils";

export type IntakeResult =
  | { status: "unauthorized" | "invalid" }
  | { status: "duplicate"; title: string }
  | { status: "ready" | "partial"; draft: IntakeDraft };

export async function prepareWebsite(raw: string, currentId?: string): Promise<IntakeResult> {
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

  const meta = await previewWebsiteMetadata(url).catch(() => null);
  const draft = suggestIntake(url, meta, categories);
  return { status: meta?.title || meta?.siteName || meta?.description ? "ready" : "partial", draft };
}
