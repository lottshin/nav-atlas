"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { OrderEdit, OrderScope, SiteEdit } from "@/lib/directory-order";
import { auth, signOut } from "@/auth";
import { ADMIN_LOCALE_COOKIE, resolveAdminLocale } from "@/lib/admin-locale";
import { resolveBuiltinIcon } from "@/lib/category-icons";
import { getStorageMode, getTaskRunnerBatchLimit } from "@/lib/env";
import { cleanupFaviconCache } from "@/lib/favicon-cache";
import { warmCachedFavicon } from "@/lib/favicon-cache";
import { prepareFavicon } from "@/lib/favicon-delivery";
import { forgetArchive, trimArchives } from "@/lib/recovery-files";
import { withGuideWrite } from "@/lib/guide-archive";
import { runPendingJobs } from "@/lib/job-runner";
import { configurePatrol, patrolBatch, type PatrolScope } from "@/lib/patrol";
import { parseSiteFile } from "@/components/admin/import-preview";
import { getMetadataMapForLinks, getMetadataRetryCandidateIds, queueMetadataRefresh, refreshLinkMetadata } from "@/lib/metadata";
import { isImageLikeFavicon } from "@/lib/favicon-sources";
import { isRemoteFaviconSource } from "@/lib/favicon-sources";
import {
  bulkDeleteLinks,
  captureBackup,
  previewRecovery,
  restoreArchive,
  applySiteEdit,
  getOrderSheet,
  reorderDirectory,
  createCategory,
  createLink,
  deleteCategory,
  reviewLinkRemoval,
  getSettings,
  importLinksBatch,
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
import { cancelJob, enqueueSearchReindex, retryJob } from "@/lib/tasks";
import type {
  CreateCategoryInput,
  CreateCollectionInput,
  CreateLinkInput,
  CreateSavedViewInput,
  CreateTagInput,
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
  revalidatePath("/admin/recovery");
  revalidatePath("/admin/health");
  revalidatePath("/admin/seo");
  revalidatePath("/admin/guides");
  revalidatePath("/guides");
  revalidatePath("/guides/[slug]", "page");
  revalidatePath("/sitemap.xml");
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

  // Updating the cookie already re-renders this route. A redirect would discard
  // the active settings panel (a client-side hash) and any unsaved form fields.
  if (returnTo.split("?")[0] === "/admin/settings") return;
  redirect(returnTo.startsWith("/admin") ? returnTo : "/admin");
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
    const message = remove ? msg("分类已移入回收站。", "Category moved to trash.") : msg("分类已保存。", "Category saved.");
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
    case "Invalid illustration":
      return message("请选择现有插画，或切回自动配图。", "Choose a listed illustration or use automatic artwork.");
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
      illustration: optional("illustration"),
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
    if (!isImageLikeFavicon(baseInput.icon) || isRemoteFaviconSource(baseInput.icon)) {
      after(() => prepareFavicon(saved.id));
    }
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

export async function loadOrderAction(scope: OrderScope) {
  await requireAdmin();
  return getOrderSheet(scope);
}

export async function changeOrderAction(edit: OrderEdit) {
  await requireAdmin();
  try {
    const undo = await reorderDirectory(edit);
    revalidateAdminSurfaces();
    return { ok: true as const, undo };
  } catch (error) {
    const conflict = error instanceof Error && (error.message === "Order changed" || ("code" in error && error.code === "P2034"));
    return { ok: false as const, conflict };
  }
}

export async function changeSitesAction(edit: SiteEdit) {
  await requireAdmin();
  await applySiteEdit(edit);
  if (getStorageMode() === "database" && edit.field === "categoryId") {
    const linkIds = edit.changes.map(change => change.id);
    after(async () => { await enqueueSearchReindex({ scope: "links", linkIds }, 2); });
  }
  revalidateAdminSurfaces();
}

// Single and multiple selections use the same review and confirmation path.
export async function bulkDeleteLinksAction(formData: FormData) {
  await requireAdmin();
  const ids = parseSelectedIds(formData.get("ids"));

  if (!ids.length || ids.length > 25) throw new Error("Invalid site selection");
  const revision = safeTrim(formData.get("revision"));
  if (!revision) return reviewLinkRemoval(ids);
  const changed = await bulkDeleteLinks(ids, revision);
  if (changed) return changed;
  if (getStorageMode() === "database") {
    after(async () => { await deleteSearchDocuments(ids); });
  }
  revalidateAdminSurfaces();
  return null;
}

export async function bulkRefreshFaviconAction(formData: FormData) {
  await requireAdmin();
  const ids = parseSelectedIds(formData.get("ids"));

  if (!ids.length || ids.length > 25) throw new Error("Invalid site selection");
  // Keep known-good URLs and files until a replacement is available.
  after(() => Promise.all(ids.map(id => prepareFavicon(id, undefined, true))));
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

export async function togglePatrol(form: FormData) {
  await requireAdmin();
  await configurePatrol(form.get("enabled") === "yes");
  revalidatePath("/admin/health");
  revalidatePath("/admin");
}

export async function checkLinksAction(scope: PatrolScope, ids: string[]) {
  await requireAdmin();
  if (!["all","review","due","details","single"].includes(scope) ||
    !Array.isArray(ids) || !ids.length || ids.length > 4 || (scope === "single" && ids.length !== 1) ||
    ids.some(id => typeof id !== "string" || !id || id.length > 255)) throw new Error("Invalid check selection");
  const batch = await patrolBatch(scope, ids);
  if (batch?.count) revalidateAdminSurfaces();
  return batch;
}

export async function createBackupAction() {
  await requireAdmin();
  await captureBackup("manual");
  revalidatePath("/admin/recovery");
}

export async function removeArchiveAction(key: string) {
  await requireAdmin();
  await withGuideWrite(() => forgetArchive(key));
  revalidatePath("/admin/recovery");
}

export async function previewRecoveryAction(key: string) {
  await requireAdmin();
  return previewRecovery(key);
}

export async function restoreArchiveAction(key: string, revision: string) {
  await requireAdmin();
  await restoreArchive(key, revision);
  if (getStorageMode() === "database") {
    after(async () => { await enqueueSearchReindex({ scope: "full" }, 2); });
  }
  revalidateAdminSurfaces();
}

export async function applyImportBatchAction(formData: FormData) {
  if (!(await auth())?.user) return { status: "unauthorized" as const };

  const conflictModeValue = safeTrim(formData.get("conflictMode"));
  const conflictMode = conflictModeValue === "overwrite" || conflictModeValue === "duplicate" ? conflictModeValue : "skip";
  const importFile = formData.get("importFile");
  if (!(importFile instanceof File) || importFile.size === 0) {
    return { status: "invalid" as const };
  }

  let parsed: ReturnType<typeof parseSiteFile>;
  let mappings: Record<string, string>;
  try {
    parsed = parseSiteFile(importFile.name, await importFile.text());
    mappings = parseJsonField<Record<string, string>>(formData.get("mappings"));
    if (!parsed.items.length || !mappings || typeof mappings !== "object" || Array.isArray(mappings) ||
        Object.values(mappings).some(value => typeof value !== "string")) return { status: "invalid" as const };
    parsed.items.forEach(item => {
      assertUrl(item.url);
      assertSafeIcon(item.icon);
    });
  } catch {
    return { status: "invalid" as const };
  }

  try {
    await captureBackup("import");
    await trimArchives();
  } catch { return { status: "backup" as const }; }
  const { batch, importedLinkIds } = await importLinksBatch({ ...parsed, mappings, filename: importFile.name, conflictMode });
  let queueFailed = false;
  if (getStorageMode() === "database" && importedLinkIds.length) {
    const results = await Promise.allSettled([
      queueMetadataRefresh(importedLinkIds),
      enqueueSearchReindex({ scope: "links", linkIds: importedLinkIds }, 3)
    ]);
    queueFailed = results.some(result => result.status === "rejected");
  }

  revalidateAdminSurfaces();
  return { status: "ok" as const, imported: batch.importedCount, skipped: batch.skippedCount, queueFailed };
}

export async function saveSettingsAction(formData: FormData) {
  await requireAdmin();

  const current = await getSettings();
  const value = (name: keyof UpdateSettingsInput) =>
    formData.has(name) ? safeTrim(formData.get(name)) || DEFAULT_SETTINGS[name] : current[name];
  const [previousZh, previousEn = ""] = current.brandMark.split("/");
  const brandZh = formData.has("brandZh") ? safeTrim(formData.get("brandZh")) : previousZh;
  const brandEn = formData.has("brandEn") ? safeTrim(formData.get("brandEn")) : previousEn;
  // The slash separates the two labels in legacy stores.
  if ((formData.has("brandZh") && (!brandZh || brandZh.includes("/"))) ||
      (formData.has("brandEn") && brandEn.includes("/"))) {
    return { error: "invalid-brand" as const };
  }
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

// A batch only retries visible failures. Recheck their status at click time.
export async function refreshPageDetailsAction(ids: string[], onlyFailed: boolean) {
  await requireAdmin();
  if (!Array.isArray(ids) || !ids.length || ids.length > 10 || !ids.every(id => typeof id === "string" && id.length <= 180)) {
    throw new Error("Invalid selection");
  }
  const selected = [...new Set(ids)];
  const metadata = onlyFailed ? await getMetadataMapForLinks(selected) : null;
  const targets = selected.filter(id => !metadata || metadata.get(id)?.fetchStatus === "error");
  if (!targets.length) return { total: 0, failed: 0 };
  let failed = 0;
  if (getStorageMode() === "database") {
    await queueMetadataRefresh(targets);
  } else {
    const queue = targets.slice();
    async function next() {
      let id: string | undefined;
      while ((id = queue.shift())) {
        const record = await refreshLinkMetadata(id).catch(() => null);
        if (record?.fetchStatus !== "ok") failed++;
      }
    }
    await Promise.all([next(), next(), next()]);
    after(() => Promise.all(targets.map(id => prepareFavicon(id))));
  }
  revalidateAdminSurfaces();
  return { total: targets.length, failed };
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
