"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { generateDescription, getDescriptionModel, listProviderModels, saveDescriptionModel, testProvider } from "@/lib/description-model";
import type { ModelDraft } from "@/lib/model-protocol";
import type { DescriptionInput, DescriptionResult, SaveModelResult } from "@/lib/description-model";
import { normalizeWebsiteUrl } from "@/lib/link-editor";
import { previewWebsiteMetadata } from "@/lib/metadata";

export async function descriptionModelEnabledAction(): Promise<boolean> {
  if (!(await auth())?.user) return false;
  return (await getDescriptionModel()).enabled;
}

export async function generateDescriptionAction(input: DescriptionInput): Promise<DescriptionResult> {
  if (!(await auth())?.user) return { ok: false, reason: "disabled" };
  const url = typeof input?.url === "string" && normalizeWebsiteUrl(input.url);
  if (!url) return { ok: false, reason: "invalid" };
  if (!(await getDescriptionModel()).enabled) return { ok: false, reason: "disabled" };
  const target = new URL(url);
  target.search = target.hash = "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  const meta = description ? null : await previewWebsiteMetadata(target.href).catch(() => null);
  return generateDescription({
    url: target.href, title: input.title, pageTitle: meta?.title || input.pageTitle,
    description: description || meta?.description
  });
}

export async function listModelsAction(input: ModelDraft) {
  if (!(await auth())?.user) return { ok: false, reason: "disabled" } as const;
  return listProviderModels(input);
}

export async function testConnectionAction(input: ModelDraft) {
  if (!(await auth())?.user) return { ok: false, reason: "disabled", elapsedMs: 0 } as const;
  return testProvider(input);
}

export async function configureDescriptionAction(input: ModelDraft | null): Promise<SaveModelResult> {
  if (!(await auth())?.user) return { ok: false, reason: "failed" };
  const result = await saveDescriptionModel(input);
  if (result.ok) revalidatePath("/admin/settings");
  return result;
}
