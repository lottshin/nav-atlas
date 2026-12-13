"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { auth, signOut } from "@/auth";
import { ADMIN_LOCALE_COOKIE, resolveAdminLocale } from "@/lib/admin-locale";
import { resolveBuiltinIcon } from "@/lib/category-icons";
import { getStorageMode, getTaskRunnerBatchLimit } from "@/lib/env";
import { cleanupFaviconCache } from "@/lib/favicon-cache";
import { hasAnyCachedFaviconSource } from "@/lib/favicon-cache";
import { warmCachedFavicon } from "@/lib/favicon-cache";
import { runPendingJobs } from "@/lib/job-runner";
import { HEALTH_CHECK_CONCURRENCY, HEALTH_CHECK_REQUEST_LIMIT, HEALTH_STALE_DAYS, HEALTH_STALE_WINDOW_MS, runLinkHealthCheck } from "@/lib/health";
import { parseBookmarksHtmlText, parseJsonImportText } from "@/lib/import-utils";
import { getMetadataMapForLinks, getMetadataRetryCandidateIds, queueMetadataRefresh, refreshLinkMetadata } from "@/lib/metadata";
import { buildFaviconSources, isImageLikeFavicon } from "@/lib/favicon-sources";
import { isRemoteFaviconSource } from "@/lib/favicon-sources";
import {
  bulkDeleteLinks,
  bulkRefreshLinksFavicon,
  bulkSetLinksFeatured,
  bulkUpdateLinkCategory,
  createCategory,
  createLink,
  deleteCategory,
  deleteLink,
  getLinkRecords,
  getSettings,
  importLinksBatch,
  recordLinkHealthCheck,
  updateCategory,
  updateLink,
  updateSettings
} from "@/lib/repository";
import { deleteSearchDocuments } from "@/lib/search-index";
import {
  createCollection,
  createSavedView,
  createTag,
  deleteCollection,
  deleteSavedView,
  deleteTag,
  updateCollection,
  updateSavedView,
  updateTag
} from "@/lib/taxonomy";
import { cancelJob, enqueueJob, enqueueSearchReindex, retryJob } from "@/lib/tasks";
import type {
  CreateCategoryInput,
  CreateCollectionInput,
  CreateLinkInput,
  CreateSavedViewInput,
  CreateTagInput,
  LinkRecord,
  SavedViewQueryState,
  UpdateCollectionInput,
  UpdateSavedViewInput,
  UpdateSettingsInput,
  UpdateTagInput
} from "@/lib/types";
import { isHttpUrl, isSafeIconInput } from "@/lib/url-safety";
import { DEFAULT_SETTINGS, resolveSecondaryEntrySource, safeTrim } from "@/lib/utils";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user) {
    throw new Error("Unauthorized");
  }
}

function parseOrder(value: FormDataEntryValue | null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseFeatured(value: FormDataEntryValue | null) {
  return value === "on" || value === "true";
}

function parseSelectedIds(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.trim()) {
    return [];
  }

  const parsed = JSON.parse(value) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("Invalid selection payload");
  }

  return [...new Set(parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0))];
}

function assertUrl(value: string) {
  if (!isHttpUrl(value)) {
    throw new Error("Invalid URL");
  }
}

function assertSafeIcon(value: string) {
  if (!isSafeIconInput(value)) {
    throw new Error("Invalid URL");
  }
}

function parseJsonField<T>(value: FormDataEntryValue | null): T {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("Missing JSON payload");
  }

  return JSON.parse(value) as T;
}

function parseSavedViewQueryState(formData: FormData): SavedViewQueryState {
  const featured = safeTrim(formData.get("featured"));
  const status = safeTrim(formData.get("status"));
  const sort = safeTrim(formData.get("sort"));

  return {
    q: safeTrim(formData.get("q")),
    category: safeTrim(formData.get("category")),
    tag: safeTrim(formData.get("tag")),
    collection: safeTrim(formData.get("collection")),
    featured: featured === "true" || featured === "false" ? featured : "all",
    status: status === "healthy" || status === "warning" || status === "broken" || status === "unknown" ? status : "all",
    sort: sort === "title" || sort === "recent" || sort === "featured" ? sort : "relevance"
  };
}

function revalidateAdminSurfaces() {
  revalidatePath("/");
  revalidatePath("/search");
  revalidatePath("/admin/directory");
  revalidatePath("/admin");
  revalidatePath("/admin/links");
  revalidatePath("/admin/metadata");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/tags");
  revalidatePath("/admin/collections");
  revalidatePath("/admin/views");
  revalidatePath("/admin/settings");
  revalidatePath("/admin/import");
  revalidatePath("/admin/health");
  revalidatePath("/admin/tasks");
  revalidatePath("/category/[slug]", "page");
  revalidatePath("/tag/[slug]", "page");
  revalidatePath("/collection/[slug]", "page");
  revalidatePath("/view/[slug]", "page");
}

export async function setAdminLocaleAction(formData: FormData) {
  const locale = resolveAdminLocale(safeTrim(formData.get("locale")));
  const returnTo = safeTrim(formData.get("returnTo"));
  const cookieStore = await cookies();

  cookieStore.set(ADMIN_LOCALE_COOKIE, locale, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365
  });

  redirect(returnTo.startsWith("/admin") ? returnTo : "/admin");
}

async function executeHealthChecks(links: Awaited<ReturnType<typeof getLinkRecords>>) {
  if (!links.length) {
    return {
      attempted: 0,
      failedCount: 0,
      successCount: 0
    };
  }

  let successCount = 0;
  let failedCount = 0;

  for (let index = 0; index < links.length; index += HEALTH_CHECK_CONCURRENCY) {
    const batch = links.slice(index, index + HEALTH_CHECK_CONCURRENCY);

    const results = await Promise.allSettled(
      batch.map(async (link) => {
        const result = await runLinkHealthCheck(link);
        await recordLinkHealthCheck(link.id, result);
      })
    );

    results.forEach((result) => {
      if (result.status === "fulfilled") {
        successCount += 1;
      } else {
        failedCount += 1;
      }
    });
  }

  return {
    attempted: links.length,
    failedCount,
    successCount
  };
}

async function enqueueHealthChecks(links: LinkRecord[]) {
  await Promise.all(
    links.map((link) =>
      enqueueJob("HEALTH_CHECK", {
        payload: { linkId: link.id },
        priority: link.status === "broken" ? 4 : link.status === "warning" ? 3 : 2
      })
    )
  );
}

function isHealthCheckStale(lastCheckedAt: string | null) {
  if (!lastCheckedAt) {
    return true;
  }

  const checkedAt = Date.parse(lastCheckedAt);
  if (Number.isNaN(checkedAt)) {
    return true;
  }

  return Date.now() - checkedAt >= HEALTH_STALE_WINDOW_MS;
}

function needsAttention(link: LinkRecord) {
  return !link.lastCheckedAt || link.status === "broken" || link.status === "warning" || link.status === "unknown" || isHealthCheckStale(link.lastCheckedAt);
}

function getHealthPriority(link: LinkRecord) {
  if (!link.lastCheckedAt) {
    return 0;
  }

  if (link.status === "broken") {
    return 1;
  }

  if (link.status === "warning") {
    return 2;
  }

  if (link.status === "unknown") {
    return 3;
  }

  if (isHealthCheckStale(link.lastCheckedAt)) {
    return 4;
  }

  return 5;
}

function sortHealthQueue(links: LinkRecord[]) {
  return [...links].sort((left, right) => {
    const priorityDelta = getHealthPriority(left) - getHealthPriority(right);
    if (priorityDelta !== 0) {
      return priorityDelta;
    }

    const leftCheckedAt = left.lastCheckedAt ? Date.parse(left.lastCheckedAt) : 0;
    const rightCheckedAt = right.lastCheckedAt ? Date.parse(right.lastCheckedAt) : 0;
    const safeLeftCheckedAt = Number.isNaN(leftCheckedAt) ? 0 : leftCheckedAt;
    const safeRightCheckedAt = Number.isNaN(rightCheckedAt) ? 0 : rightCheckedAt;
    return safeLeftCheckedAt - safeRightCheckedAt || left.title.localeCompare(right.title, "en");
  });
}

function redirectToHealthPage(input: {
  attempted: number;
  failedCount: number;
  queuedCount?: number;
  remainingCount: number;
  scope: "all" | "attention" | "single";
  successCount: number;
}) {
  const params = new URLSearchParams({
    attempted: String(input.attempted),
    failed: String(input.failedCount),
    queued: String(input.queuedCount ?? 0),
    remaining: String(input.remainingCount),
    scope: input.scope,
    staleDays: String(HEALTH_STALE_DAYS),
    success: String(input.successCount)
  });

  redirect(`/admin/health?${params.toString()}`);
}

export type CategoryActionState = { status: "idle" | "success" | "error"; message: string; id?: string };

async function changeCategory(formData: FormData, remove: boolean) {
  await requireAdmin();
  const id = safeTrim(formData.get("id"));
  let savedId = id;
  if (remove) {
    if (!id) throw new Error("Category not found");
    await deleteCategory(id);
  } else {
    const input: CreateCategoryInput = {
      name: safeTrim(formData.get("name")),
      slug: safeTrim(formData.get("slug")),
      description: safeTrim(formData.get("description")),
      icon: safeTrim(formData.get("icon")),
      sortOrder: parseOrder(formData.get("sortOrder"))
    };
    const saved = id ? await updateCategory({ id, ...input }) : await createCategory(input);
    savedId = saved.id;
  }
  let queued = true;
  if (getStorageMode() === "database") {
    queued = await enqueueSearchReindex({ scope: "full" }, 2).then(() => true, () => false);
  }
  revalidateAdminSurfaces();
  return { id: savedId, queued };
}

async function categoryFeedback(formData: FormData, remove: boolean): Promise<CategoryActionState> {
  const msg = (zh: string, en: string) => safeTrim(formData.get("locale")) === "en" ? en : zh;
  try {
    const { id, queued } = await changeCategory(formData, remove);
    const message = remove ? msg("分类已删除。", "Category deleted.") : msg("分类已保存。", "Category saved.");
    return {
      id,
      status: "success",
      message: queued ? message : message + msg("请稍后手动更新搜索索引。", " Refresh the search index later.")
    };
  } catch (error) {
    const messages = new Map([
      ["Unauthorized", msg("登录已过期，请重新登录。", "Sign in again to continue.")],
      ["Category name is required", msg("请输入分类名称。", "Enter a category name.")],
      ["Duplicate category", msg("已有同名分类，请换个名称。", "This category name is already in use.")],
      ["Invalid category slug", msg("无法识别该地址。留空即可自动生成。", "Invalid path. Leave it blank to generate one.")],
      ["Duplicate category slug", msg("这个分类地址已被使用，请换一个。", "This category path is already in use.")],
      ["Category is not empty", msg("请先把分类里的站点移到其他分类。", "Move the sites to another category first.")],
      ["Category not found", msg("分类已不存在，请刷新列表。", "This category no longer exists. Reload the list.")]
    ]);
    const reason = error instanceof Error ? error.message : "";
    return {
      status: "error",
      message: messages.get(reason) ?? msg("操作失败，请刷新后重试。", "Reload the list and try again.")
    };
  }
}

export async function saveCategoryFeedbackAction(_state: CategoryActionState, data: FormData) {
  return categoryFeedback(data, false);
}

export async function removeCategoryFeedbackAction(_state: CategoryActionState, data: FormData) {
  return categoryFeedback(data, true);
}

export async function saveCategoryAction(formData: FormData) {
  await changeCategory(formData, false);
}

export async function removeCategoryAction(formData: FormData) {
  await changeCategory(formData, true);
}

export async function saveTagAction(formData: FormData) {
  await requireAdmin();

  const id = safeTrim(formData.get("id"));
  const baseInput: CreateTagInput = {
    name: safeTrim(formData.get("name")),
    description: safeTrim(formData.get("description")),
    sortOrder: parseOrder(formData.get("sortOrder")),
    linkIds: parseSelectedIds(formData.get("linkIds"))
  };

  if (!baseInput.name) {
    throw new Error("Tag name is required");
  }

  if (id) {
    const input: UpdateTagInput = { id, ...baseInput };
    await updateTag(input);
  } else {
    await createTag(baseInput);
  }

  if (getStorageMode() === "database") {
    await enqueueSearchReindex({ scope: "full" }, 2);
  }

  revalidateAdminSurfaces();
}

export async function removeTagAction(formData: FormData) {
  await requireAdmin();

  const id = safeTrim(formData.get("id"));
  if (!id) {
    throw new Error("Tag id is required");
  }

  await deleteTag(id);

  if (getStorageMode() === "database") {
    await enqueueSearchReindex({ scope: "full" }, 2);
  }

  revalidateAdminSurfaces();
}

export async function saveCollectionAction(formData: FormData) {
  await requireAdmin();

  const id = safeTrim(formData.get("id"));
  const baseInput: CreateCollectionInput = {
    name: safeTrim(formData.get("name")),
    description: safeTrim(formData.get("description")),
    published: parseFeatured(formData.get("published")),
    sortOrder: parseOrder(formData.get("sortOrder")),
    linkIds: parseSelectedIds(formData.get("linkIds"))
  };

  if (!baseInput.name) {
    throw new Error("Collection name is required");
  }

  if (id) {
    const input: UpdateCollectionInput = { id, ...baseInput };
    await updateCollection(input);
  } else {
    await createCollection(baseInput);
  }

  if (getStorageMode() === "database") {
    await enqueueSearchReindex({ scope: "full" }, 2);
  }

  revalidateAdminSurfaces();
}

export async function removeCollectionAction(formData: FormData) {
  await requireAdmin();

  const id = safeTrim(formData.get("id"));
  if (!id) {
    throw new Error("Collection id is required");
  }

  await deleteCollection(id);

  if (getStorageMode() === "database") {
    await enqueueSearchReindex({ scope: "full" }, 2);
  }

  revalidateAdminSurfaces();
}

export async function saveSavedViewAction(formData: FormData) {
  await requireAdmin();

  const id = safeTrim(formData.get("id"));
  const baseInput: CreateSavedViewInput = {
    name: safeTrim(formData.get("name")),
    description: safeTrim(formData.get("description")),
    published: parseFeatured(formData.get("published")),
    sortOrder: parseOrder(formData.get("sortOrder")),
    queryState: parseSavedViewQueryState(formData)
  };

  if (!baseInput.name) {
    throw new Error("View name is required");
  }

  if (id) {
    const input: UpdateSavedViewInput = { id, ...baseInput };
    await updateSavedView(input);
  } else {
    await createSavedView(baseInput);
  }

  revalidateAdminSurfaces();
}

export async function removeSavedViewAction(formData: FormData) {
  await requireAdmin();

  const id = safeTrim(formData.get("id"));
  if (!id) {
    throw new Error("View id is required");
  }

  await deleteSavedView(id);
  revalidateAdminSurfaces();
}

export type SaveLinkActionState = {
  status: "idle" | "success" | "error";
  message: string;
  requestId: string | null;
  editorSessionKey: string | null;
};

function formatSaveLinkError(error: unknown, locale: "zh" | "en") {
  const message = (zh: string, en: string) => locale === "zh" ? zh : en;
  const code = error && typeof error === "object" && "code" in error ? error.code : null;

  if (code === "P2003") return message("这个分类不存在，请重新选择。", "This category no longer exists. Choose another.");
  if (code === "P2034") return message("其他人刚刚编辑了这条记录，请刷新后重试。", "This site changed. Reload and try again.");
  switch (error instanceof Error ? error.message : "") {
    case "Unauthorized":
      return message("登录已过期，请重新登录后再保存。", "Your session expired. Sign in and try again.");
    case "Missing category":
      return message("请选择一个现有分类。", "Choose an existing category.");
    case "Invalid URL":
      return message("请输入网址，例如 example.com。", "Enter a website address, such as example.com.");
    case "Invalid icon":
      return message("请检查图标地址，或留空使用自动图标。", "Check the icon address or leave it blank for automatic selection.");
    case "Invalid cover":
      return message("请用 HTTPS 图片链接或站内图片路径，留空则自动配图。", "Use an HTTPS image URL or a local image path. Leave blank for automatic art.");
    case "Duplicate URL":
      return message("这个网址已经收录了。请搜索已有站点进行编辑。", "This URL is already listed. Search for it to edit the existing site.");
    case "Link not found":
      return message("原站点已不存在，请刷新列表。", "This site no longer exists. Refresh the list.");
    case "Title too long":
      return message("中英文标题各不超过 200 个字符。", "Limit each title to 200 characters.");
    case "Description too long":
      return message("中英文简介各不超过 2000 个字符。", "Limit each description to 2,000 characters.");
    case "Invalid order":
      return message("请用整数排序。", "Use a whole number for ordering.");
    default:
      return message("保存失败，请重试。", "Could not save this site. Please try again.");
  }
}

export async function saveLinkAction(_previousState: SaveLinkActionState, formData: FormData): Promise<SaveLinkActionState> {
  const locale = safeTrim(formData.get("locale")) === "zh" ? "zh" : "en";
  const editorSessionKey = safeTrim(formData.get("editorSessionKey")) || null;
  const requestId = `${Date.now()}`;

  try {
    await requireAdmin();

    const id = safeTrim(formData.get("id"));
    const optional = (key: string) => formData.has(key) ? safeTrim(formData.get(key)) || null : undefined;
    const baseInput: CreateLinkInput = {
      titleEn: optional("titleEn"),
      descriptionEn: optional("descriptionEn"),
      coverUrl: optional("coverUrl"),
      title: safeTrim(formData.get("title")),
      url: safeTrim(formData.get("url")),
      description: safeTrim(formData.get("description")),
      icon: safeTrim(formData.get("icon")),
      displayChipPrimary: safeTrim(formData.get("displayChipPrimary")) || null,
      displayChipSecondary: safeTrim(formData.get("displayChipSecondary")) || null,
      categoryId: safeTrim(formData.get("categoryId")),
      sortOrder: parseOrder(formData.get("sortOrder")),
      featured: parseFeatured(formData.get("featured"))
    };

    if (!isSafeIconInput(baseInput.icon)) throw new Error("Invalid icon");

    const saved = id
      ? await updateLink({ id, ...baseInput })
      : await createLink(baseInput);
    let queueFailed = false;
    if (getStorageMode() === "database") {
      // The write is committed. Never report it as lost if a follow-up job fails.
      const jobs = [enqueueSearchReindex({ scope: "links", linkIds: [saved.id] }, 3)];
      const refresh = !("urlChanged" in saved) || saved.urlChanged;
      const results = await Promise.allSettled([...jobs, ...(refresh ? [queueMetadataRefresh([saved.id])] : [])]);
      queueFailed = results.some(result => result.status === "rejected");
    }

    revalidateAdminSurfaces();

    return {
      status: "success",
      message: queueFailed
        ? locale === "zh" ? "已保存，但自动更新未排队，请稍后手动刷新。" : "Saved. Automatic refresh could not be queued; retry it later."
        : locale === "zh" ? (id ? "站点已保存。" : "已收录新站点。") : (id ? "Site saved." : "Site added."),
      requestId,
      editorSessionKey
    };
  } catch (error) {
    return {
      status: "error",
      message: formatSaveLinkError(error, locale),
      requestId,
      editorSessionKey
    };
  }
}

export async function removeLinkAction(formData: FormData) {
  await requireAdmin();
  const id = safeTrim(formData.get("id"));
  if (!id) {
    throw new Error("Link id is required");
  }

  await deleteLink(id);
  if (getStorageMode() === "database") {
    await deleteSearchDocuments([id]);
  }
  revalidateAdminSurfaces();
}

export async function bulkAssignCategoryAction(formData: FormData) {
  await requireAdmin();
  const ids = parseSelectedIds(formData.get("ids"));
  const categoryId = safeTrim(formData.get("categoryId"));

  if (!ids.length || !categoryId) {
    throw new Error("Bulk category update requires ids and a category");
  }

  await bulkUpdateLinkCategory(ids, categoryId);
  if (getStorageMode() === "database") {
    await enqueueSearchReindex({ scope: "links", linkIds: ids }, 2);
  }
  revalidateAdminSurfaces();
}

export async function bulkFeatureLinksAction(formData: FormData) {
  await requireAdmin();
  const ids = parseSelectedIds(formData.get("ids"));

  if (!ids.length) {
    throw new Error("No links selected");
  }

  await bulkSetLinksFeatured(ids, true);
  revalidateAdminSurfaces();
}

export async function bulkUnfeatureLinksAction(formData: FormData) {
  await requireAdmin();
  const ids = parseSelectedIds(formData.get("ids"));

  if (!ids.length) {
    throw new Error("No links selected");
  }

  await bulkSetLinksFeatured(ids, false);
  revalidateAdminSurfaces();
}

export async function bulkDeleteLinksAction(formData: FormData) {
  await requireAdmin();
  const ids = parseSelectedIds(formData.get("ids"));

  if (!ids.length) {
    throw new Error("No links selected");
  }

  await bulkDeleteLinks(ids);
  if (getStorageMode() === "database") {
    await deleteSearchDocuments(ids);
  }
  revalidateAdminSurfaces();
}

export async function bulkRefreshFaviconAction(formData: FormData) {
  await requireAdmin();
  const ids = parseSelectedIds(formData.get("ids"));

  if (!ids.length) {
    throw new Error("No links selected");
  }

  await bulkRefreshLinksFavicon(ids);
  revalidateAdminSurfaces();
}

export async function bulkRefreshMetadataAction(formData: FormData) {
  await requireAdmin();
  const ids = parseSelectedIds(formData.get("ids"));

  if (!ids.length) {
    throw new Error("No links selected");
  }

  if (getStorageMode() !== "database") {
    throw new Error("Metadata refresh requires database mode");
  }

  await queueMetadataRefresh(ids);
  revalidateAdminSurfaces();
}

export async function refreshLinkMetadataAction(formData: FormData) {
  await requireAdmin();

  const id = safeTrim(formData.get("id"));
  if (!id) {
    throw new Error("Link id is required");
  }

  if (getStorageMode() !== "database") {
    const record = await refreshLinkMetadata(id);
    if (record.faviconUrl && isRemoteFaviconSource(record.faviconUrl)) {
      await warmCachedFavicon(record.faviconUrl);
    }
    revalidateAdminSurfaces();
    return;
  }

  await queueMetadataRefresh([id]);
  revalidateAdminSurfaces();
}

export async function runAllHealthChecksAction(_formData: FormData) {
  await requireAdmin();
  const queue = sortHealthQueue(await getLinkRecords());
  const links = queue.slice(0, HEALTH_CHECK_REQUEST_LIMIT);
  const storageMode = getStorageMode();

  if (storageMode === "database") {
    await enqueueHealthChecks(links);
    revalidateAdminSurfaces();
    redirectToHealthPage({
      attempted: 0,
      failedCount: 0,
      queuedCount: links.length,
      remainingCount: Math.max(queue.length - links.length, 0),
      scope: "all",
      successCount: 0
    });
  }

  const result = await executeHealthChecks(links);
  revalidateAdminSurfaces();
  redirectToHealthPage({
    ...result,
    remainingCount: Math.max(queue.length - links.length, 0),
    scope: "all"
  });
}

export async function runAttentionHealthChecksAction(_formData: FormData) {
  await requireAdmin();
  const queue = sortHealthQueue((await getLinkRecords()).filter((link) => needsAttention(link)));
  const links = queue.slice(0, HEALTH_CHECK_REQUEST_LIMIT);
  const storageMode = getStorageMode();

  if (storageMode === "database") {
    await enqueueHealthChecks(links);
    revalidateAdminSurfaces();
    redirectToHealthPage({
      attempted: 0,
      failedCount: 0,
      queuedCount: links.length,
      remainingCount: Math.max(queue.length - links.length, 0),
      scope: "attention",
      successCount: 0
    });
  }

  const result = await executeHealthChecks(links);

  revalidateAdminSurfaces();
  redirectToHealthPage({
    ...result,
    remainingCount: Math.max(queue.length - links.length, 0),
    scope: "attention"
  });
}

export async function runSingleHealthCheckAction(formData: FormData) {
  await requireAdmin();
  const id = safeTrim(formData.get("id"));

  if (!id) {
    throw new Error("Link id is required");
  }

  const link = (await getLinkRecords()).find((item) => item.id === id);
  if (!link) {
    throw new Error("Link not found");
  }

  if (getStorageMode() === "database") {
    await enqueueHealthChecks([link]);
    revalidateAdminSurfaces();
    redirectToHealthPage({
      attempted: 0,
      failedCount: 0,
      queuedCount: 1,
      remainingCount: 0,
      scope: "single",
      successCount: 0
    });
  }

  const result = await executeHealthChecks([link]);
  revalidateAdminSurfaces();
  redirectToHealthPage({
    ...result,
    remainingCount: 0,
    scope: "single"
  });
}

export async function applyImportBatchAction(formData: FormData) {
  await requireAdmin();

  const sourceType = safeTrim(formData.get("sourceType")) === "bookmarks-html" ? "bookmarks-html" : "json";
  const filename = safeTrim(formData.get("filename")) || null;
  const conflictModeValue = safeTrim(formData.get("conflictMode"));
  const conflictMode = conflictModeValue === "overwrite" || conflictModeValue === "duplicate" ? conflictModeValue : "skip";
  const importFile = formData.get("importFile");
  const mappings = parseJsonField<Record<string, string>>(formData.get("mappings"));
  if (!(importFile instanceof File) || importFile.size === 0) {
    throw new Error("Import file is required");
  }

  const fileText = await importFile.text();
  const items = sourceType === "bookmarks-html" ? parseBookmarksHtmlText(fileText) : parseJsonImportText(fileText);

  const normalizedItems = items
    .map((item) => ({
      ...item,
      title: item.title.trim(),
      url: item.url.trim(),
      description: item.description.trim(),
      icon: item.icon.trim(),
      sourceCategory: item.sourceCategory.trim() || "Imported",
      sortOrder: Number.isFinite(Number(item.sortOrder)) ? Number(item.sortOrder) : 0
    }))
    .filter((item) => item.title && item.url);

  if (!normalizedItems.length) {
    throw new Error("No valid import items provided");
  }

  normalizedItems.forEach((item) => {
    assertUrl(item.url);
    assertSafeIcon(item.icon);
  });

  const importResult = await importLinksBatch({
    items: normalizedItems,
    mappings,
    sourceType,
    filename,
    conflictMode
  });

  if (getStorageMode() === "database" && importResult.importedLinkIds.length) {
    await queueMetadataRefresh(importResult.importedLinkIds);
    await enqueueSearchReindex({ scope: "links", linkIds: importResult.importedLinkIds }, 3);
  }

  revalidateAdminSurfaces();
}

export async function saveSettingsAction(formData: FormData) {
  await requireAdmin();

  const current = await getSettings();
  const value = (name: keyof UpdateSettingsInput) =>
    formData.has(name) ? safeTrim(formData.get(name)) || DEFAULT_SETTINGS[name] : current[name];
  const [previousZh, previousEn = ""] = current.brandMark.split("/");
  const brandZh = formData.has("brandZh") ? safeTrim(formData.get("brandZh")) : previousZh;
  const brandEn = formData.has("brandEn") ? safeTrim(formData.get("brandEn")) : previousEn;
  const input: UpdateSettingsInput = {
    siteName: value("siteName"),
    brandMark: formData.has("brandZh") || formData.has("brandEn")
      ? [brandZh || value("siteName"), brandEn].filter(Boolean).join("/")
      : value("brandMark"),
    brandSub: value("brandSub"),
    homeRailLabel: value("homeRailLabel"),
    homeRailIcon: resolveBuiltinIcon(value("homeRailIcon"), "compass"),
    heroEyebrow: value("heroEyebrow"),
    heroTitle: value("heroTitle"),
    heroSubtitle: value("heroSubtitle"),
    secondaryEntrySource: resolveSecondaryEntrySource(value("secondaryEntrySource")),
    secondaryEntryFallback: value("secondaryEntryFallback"),
    featuredSectionKicker: value("featuredSectionKicker"),
    featuredSectionTitle: value("featuredSectionTitle"),
    featuredSectionNote: value("featuredSectionNote"),
    accentColor: value("accentColor"),
    defaultTheme: value("defaultTheme") === "dark" ? "dark" : "light",
    adminBranding: value("adminBranding")
  };

  await updateSettings(input);
  revalidateAdminSurfaces();
}

export async function runTaskRunnerAction(_formData: FormData) {
  await requireAdmin();

  const result = await runPendingJobs(getTaskRunnerBatchLimit());
  revalidateAdminSurfaces();

  const params = new URLSearchParams({
    attempted: String(result.attempted),
    succeeded: String(result.succeeded),
    failed: String(result.failed)
  });

  redirect(`/admin/tasks?${params.toString()}`);
}

export async function queueFullReindexAction(_formData: FormData) {
  await requireAdmin();

  if (getStorageMode() !== "database") {
    throw new Error("Search reindex requires database mode");
  }

  await enqueueSearchReindex({ scope: "full" }, 4);
  revalidateAdminSurfaces();
  redirect("/admin/tasks?queuedReindex=1");
}

export async function queueMetadataRetryBatchAction(_formData: FormData) {
  await requireAdmin();

  if (getStorageMode() !== "database") {
    throw new Error("Metadata retry requires database mode");
  }

  const ids = await getMetadataRetryCandidateIds(getTaskRunnerBatchLimit());
  if (ids.length) {
    await queueMetadataRefresh(ids);
  }

  revalidateAdminSurfaces();
  redirect(`/admin/tasks?queuedMetadata=${ids.length}`);
}

export async function cleanupFaviconCacheAction(_formData: FormData) {
  await requireAdmin();

  const summary = await cleanupFaviconCache();
  revalidateAdminSurfaces();

  const params = new URLSearchParams({
    faviconCleanup: "1",
    faviconCleanupMeta: String(summary.removedMetaFiles),
    faviconCleanupData: String(summary.removedDataFiles),
    faviconCleanupScanned: String(summary.scannedMetaFiles),
    faviconCleanupActive: String(summary.activeSources),
    faviconCleanupInvalidMeta: String(summary.removedInvalidMetaFiles),
    faviconCleanupExpiredErrors: String(summary.removedExpiredErrorEntries),
    faviconCleanupOrphanedSuccess: String(summary.removedOrphanedSuccessEntries),
    faviconCleanupMissingData: String(summary.removedMissingDataEntries),
    faviconCleanupOrphanedData: String(summary.removedOrphanedDataFiles)
  });

  redirect(`/admin/tasks?${params.toString()}`);
}

export async function retryMetadataFailuresAction(_formData: FormData) {
  await requireAdmin();

  if (getStorageMode() !== "database") {
    throw new Error("Metadata retry requires database mode");
  }

  const ids = await getMetadataRetryCandidateIds(getTaskRunnerBatchLimit());
  if (ids.length) {
    await queueMetadataRefresh(ids);
  }

  revalidateAdminSurfaces();
  redirect(`/admin/metadata?queued=${ids.length}`);
}

export async function retryFailedMetadataAction(_formData: FormData) {
  await requireAdmin();

  if (getStorageMode() === "database") {
    const ids = await getMetadataRetryCandidateIds(getTaskRunnerBatchLimit());
    if (ids.length) {
      await queueMetadataRefresh(ids);
    }

    revalidateAdminSurfaces();
    redirect(`/admin/metadata?queued=${ids.length}`);
  }

  const links = await getLinkRecords();
  const metadataMap = await getMetadataMapForLinks(links.map((link) => link.id));
  const failedIds: string[] = [];

  for (const link of links) {
    if (link.iconMode === "builtin" && link.icon && !isImageLikeFavicon(link.icon)) {
      continue;
    }

    if (link.iconUrl && (link.iconUrl.startsWith("/") || link.iconUrl.startsWith("data:image/"))) {
      continue;
    }

    const metadata = metadataMap.get(link.id) ?? null;
    const remoteSources = buildFaviconSources({
      url: link.url,
      icon: link.icon,
      iconUrl: link.iconUrl,
      faviconUrl: metadata?.faviconUrl ?? link.faviconUrl
    }).filter((source) => /^https?:\/\//i.test(source));

    if (!remoteSources.length) {
      continue;
    }

    const hasCache = await hasAnyCachedFaviconSource(remoteSources);
    if (!hasCache) {
      failedIds.push(link.id);
    }
  }

  let retried = 0;
  for (const linkId of failedIds) {
    const record = await refreshLinkMetadata(linkId);
    if (record.faviconUrl && isRemoteFaviconSource(record.faviconUrl)) {
      await warmCachedFavicon(record.faviconUrl);
    }
    retried += 1;
  }

  revalidateAdminSurfaces();
  redirect(`/admin/metadata?retried=${retried}`);
}

export async function retryTaskAction(formData: FormData) {
  await requireAdmin();

  const id = safeTrim(formData.get("id"));
  if (!id) {
    throw new Error("Task id is required");
  }

  await retryJob(id);
  revalidateAdminSurfaces();
}

export async function cancelTaskAction(formData: FormData) {
  await requireAdmin();

  const id = safeTrim(formData.get("id"));
  if (!id) {
    throw new Error("Task id is required");
  }

  await cancelJob(id);
  revalidateAdminSurfaces();
}

export async function logoutAction() {
  await requireAdmin();
  await signOut({ redirectTo: "/admin/login" });
}
