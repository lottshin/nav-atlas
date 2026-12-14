import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

import { checkScope, checkSiteEdit, orderSheet, planOrder, type OrderEdit, type OrderRow, type OrderScope, type SiteEdit } from "./directory-order";
import type { Prisma } from "@prisma/client";
import type { ImportPreviewItem } from "@/lib/import-utils";
import { isIllustrationId } from "@/lib/illustrations";
import { normalizeCoverUrl, normalizeWebsiteUrl } from "@/lib/link-editor";
import { writeFileAtomic } from "@/lib/atomic-fs";
import { archive, archiveInfo, forgetArchive, readArchive, trashRecords, type BackupKind } from "./recovery-files";
import { recoveryPlan } from "./recovery-plan";
import { getGuideArchive, withGuideWrite } from "@/lib/guide-archive";
import { toSafeHttpUrl } from "@/lib/url-safety";
import { resolveCategoryIcon } from "@/lib/category-icons";
import { prisma } from "@/lib/prisma";
import type {
  AdminOverviewStats,
  CategoryRecord,
  CategoryWithLinks,
  CreateCategoryInput,
  CreateLinkInput,
  DirectoryStore,
  LinkCheckRecord,
  LinkMetadataRecord,
  LinkRecord,
  LinkPresentation,
  UpdateCategoryInput,
  UpdateLinkInput,
  UpdateSettingsInput
} from "@/lib/types";
import { getStorageMode } from "@/lib/env";
import type { HealthCheckResult } from "@/lib/health";
import {
  createNormalizedLink,
  ensureCategoryRecord,
  ensureDirectoryStore,
  ensureLinkMetadataRecord,
  ensureLinkRecord,
  ensureSettings,
  getDomain,
  getFaviconFallback,
  nowIso,
  slugify,
  sortCategories,
  sortLinkMetadataRecords,
  sortLinks
} from "@/lib/utils";

const LOCAL_STORE_PATH = path.join(process.cwd(), "data", "navigation-store.json");
// Next can bundle server actions and route handlers separately. A process-wide
// queue preserves read/modify/write ordering across these module instances.
const localState = globalThis as typeof globalThis & { navAtlasWrites?: Promise<void> };

type ImportLinksBatchInput = {
  items: ImportPreviewItem[];
  mappings: Record<string, string>;
  sourceType: "json" | "bookmarks-html";
  filename: string | null;
  conflictMode: "skip" | "overwrite" | "duplicate";
};

function readStorageMode() {
  return getStorageMode();
}

function resolveImportTarget(mappingValue: string | undefined, sourceCategory: string) {
  if (mappingValue?.startsWith("existing:")) {
    return {
      mode: "existing" as const,
      categoryId: mappingValue.slice("existing:".length),
      categoryName: null
    };
  }

  if (mappingValue?.startsWith("create:")) {
    return {
      mode: "create" as const,
      categoryId: null,
      categoryName: mappingValue.slice("create:".length) || sourceCategory
    };
  }

  return {
    mode: "create" as const,
    categoryId: null,
    categoryName: sourceCategory
  };
}

function resolveUniqueSlug(baseValue: string, usedSlugs: Set<string>) {
  const baseSlug = slugify(baseValue) || "category";
  let candidate = baseSlug;
  let suffix = 2;

  while (usedSlugs.has(candidate)) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  usedSlugs.add(candidate);
  return candidate;
}

async function ensureLocalStoreDir() {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true, mode: 0o700 });
}

async function ensureLocalStoreFile() {
  await ensureLocalStoreDir();
  const initialStore = JSON.stringify(ensureDirectoryStore(), null, 2);

  try {
    await fs.writeFile(LOCAL_STORE_PATH, initialStore, {
      encoding: "utf8",
      mode: 0o600,
      flag: "wx"
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
      throw error;
    }
  }
}

async function readLocalStore(): Promise<DirectoryStore> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf8");
    return ensureDirectoryStore(JSON.parse(raw) as DirectoryStore);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }

    await ensureLocalStoreFile();
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf8");
    return ensureDirectoryStore(JSON.parse(raw) as DirectoryStore);
  }
}

async function writeLocalStore(store: DirectoryStore) {
  await writeFileAtomic(LOCAL_STORE_PATH, JSON.stringify(ensureDirectoryStore(store), null, 2), "utf8");
}

async function mutateLocalStore<T>(mutator: (draft: DirectoryStore) => Promise<T> | T): Promise<T> {
  const task = (localState.navAtlasWrites ?? Promise.resolve()).then(async () => {
    const store = await readLocalStore();
    const result = await mutator(store);
    await writeLocalStore(store);
    return result;
  });

  localState.navAtlasWrites = task.then(
    () => undefined,
    () => undefined
  );

  return task;
}

function serializePrismaStore(input: {
  categories: Array<{ id: string; name: string; slug: string; description: string; icon: string; sortOrder: number }>;
  links: Array<LinkPresentation & {
    id: string;
    title: string;
    url: string;
    description: string;
    displayChipPrimary: string | null;
    displayChipSecondary: string | null;
    icon: string;
    iconMode: string;
    iconUrl: string | null;
    faviconUrl: string | null;
    normalizedDomain: string;
    status: string;
    lastCheckedAt: Date | null;
    httpStatus: number | null;
    faviconStatus: string;
    titleStatus: string;
    categoryId: string;
    featured: boolean;
    sortOrder: number;
    createdAt: Date;
    updatedAt: Date;
  }>;
  linkChecks: Array<{
    id: string;
    linkId: string;
    checkedAt: Date;
    httpStatus: number | null;
    faviconStatus: string;
    titleStatus: string;
    note: string | null;
  }>;
  importBatches: Array<{
    id: string;
    sourceType: string;
    filename: string | null;
    itemCount: number;
    importedCount: number;
    skippedCount: number;
    createdAt: Date;
  }>;
  settings: {
    id: string;
    siteName: string;
    brandMark: string;
    brandSub: string;
    homeRailLabel: string;
    homeRailIcon: string;
    heroEyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    secondaryEntrySource: string;
    secondaryEntryFallback: string;
    featuredSectionKicker: string;
    featuredSectionTitle: string;
    featuredSectionNote: string;
    accentColor: string;
    defaultTheme: string;
    adminBranding: string;
  } | null;
  linkMetadata: Array<{
    linkId: string;
    resolvedTitle: string | null;
    resolvedDescription: string | null;
    siteName: string | null;
    canonicalUrl: string | null;
    faviconUrl: string | null;
    ogImageUrl: string | null;
    lastFetchedAt: Date | null;
    fetchStatus: string;
    lastError: string | null;
  }>;
}): DirectoryStore {
  return ensureDirectoryStore({
    categories: sortCategories(input.categories.map((category) => ensureCategoryRecord(category))),
    links: sortLinks(
      input.links.map((link) =>
        ensureLinkRecord({
          ...link,
          iconMode: link.iconMode === "custom" || link.iconMode === "builtin" ? link.iconMode : "auto",
          status: link.status === "healthy" || link.status === "warning" || link.status === "broken" ? link.status : "unknown",
          faviconStatus: link.faviconStatus === "ok" || link.faviconStatus === "error" ? link.faviconStatus : "idle",
          titleStatus: link.titleStatus === "ok" || link.titleStatus === "error" ? link.titleStatus : "idle",
          lastCheckedAt: link.lastCheckedAt?.toISOString() ?? null,
          createdAt: link.createdAt.toISOString(),
          updatedAt: link.updatedAt.toISOString()
        })
      )
    ),
    linkChecks: input.linkChecks.map((check) => ({
      id: check.id,
      linkId: check.linkId,
      checkedAt: check.checkedAt.toISOString(),
      httpStatus: check.httpStatus,
      faviconStatus: check.faviconStatus === "ok" || check.faviconStatus === "error" ? check.faviconStatus : "idle",
      titleStatus: check.titleStatus === "ok" || check.titleStatus === "error" ? check.titleStatus : "idle",
      note: check.note
    })),
    importBatches: input.importBatches.map((batch) => ({
      id: batch.id,
      sourceType: batch.sourceType === "bookmarks-html" ? "bookmarks-html" : "json",
      filename: batch.filename,
      itemCount: batch.itemCount,
      importedCount: batch.importedCount,
      skippedCount: batch.skippedCount,
      createdAt: batch.createdAt.toISOString()
    })),
    settings: ensureSettings(
      input.settings
        ? {
            ...input.settings,
            secondaryEntrySource: input.settings.secondaryEntrySource === "jinrishici" ? "jinrishici" : "hitokoto",
            defaultTheme: input.settings.defaultTheme === "dark" ? "dark" : "light"
          }
        : undefined
    ),
    linkMetadata: input.linkMetadata.map((record) =>
      ensureLinkMetadataRecord({
        ...record,
        lastFetchedAt: record.lastFetchedAt?.toISOString() ?? null,
        fetchStatus: record.fetchStatus === "queued" || record.fetchStatus === "ok" || record.fetchStatus === "error" ? record.fetchStatus : "idle"
      })
    )
  });
}

async function readDatabaseStore(): Promise<DirectoryStore> {
  const [categories, links, linkChecks, importBatches, settings, linkMetadata] = await prisma.$transaction([
    prisma.category.findMany(),
    prisma.link.findMany(),
    prisma.linkCheck.findMany(),
    prisma.importBatch.findMany(),
    prisma.siteSettings.findUnique({ where: { id: "singleton" } }),
    prisma.linkMetadata.findMany()
  ]);

  return serializePrismaStore({ categories, links, linkChecks, importBatches, settings, linkMetadata });
}

async function readStoreByMode(): Promise<DirectoryStore> {
  const storageMode = readStorageMode();
  return storageMode === "database" ? readDatabaseStore() : readLocalStore();
}

export async function getStore(): Promise<DirectoryStore> {
  return readStoreByMode();
}

export async function getCategoryRecords(): Promise<CategoryRecord[]> {
  const store = await getStore();
  return store.categories;
}

export async function getLinkRecords(): Promise<LinkRecord[]> {
  const store = await getStore();
  return store.links;
}

export async function getLinkMetadataRecords(): Promise<LinkMetadataRecord[]> {
  const store = await getStore();
  return store.linkMetadata;
}

export async function getLinkChecks(): Promise<LinkCheckRecord[]> {
  const store = await getStore();
  return store.linkChecks;
}

type CheckedSite = { id: string; url: string; result: HealthCheckResult };

// A URL may have been edited or deleted during the network round trip.
// Apply one atomic write per batch, preserving editorial timestamps.
export async function storeLinkChecks(checks: CheckedSite[], accepted?: Set<string>) {
  if (!checks.length) return 0;
  if (readStorageMode() === "database") {
    return prisma.$transaction(async tx => {
      let count = 0;
      for (const { id, url, result } of checks) {
        const checkedAt = new Date(result.checkedAt);
        const site = await tx.link.findUnique({ where: { id }, select: { updatedAt: true } });
        if (!site) continue;
        const { httpStatus, faviconStatus, titleStatus, note, status, faviconUrl } = result;
        const changed = await tx.link.updateMany({
          where: { id, url, updatedAt: site.updatedAt, OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: checkedAt } }] },
          data: { status, lastCheckedAt: checkedAt, httpStatus, faviconStatus, titleStatus,
            faviconUrl: faviconUrl ?? undefined, updatedAt: site.updatedAt }
        });
        if (!changed.count) continue;
        await tx.linkCheck.create({ data: { linkId: id, checkedAt, httpStatus, faviconStatus, titleStatus, note } });
        accepted?.add(id);
        count++;
      }
      return count;
    });
  }

  return mutateLocalStore(store => {
    const sites = new Map(store.links.map(site => [site.id, site]));
    let count = 0;
    for (const { id, url, result } of checks) {
      const site = sites.get(id);
      if (!site || site.url !== url || (site.lastCheckedAt && Date.parse(site.lastCheckedAt) >= Date.parse(result.checkedAt))) continue;
      const { checkedAt, httpStatus, faviconStatus, titleStatus, note, status, faviconUrl } = result;
      Object.assign(site, { status, lastCheckedAt: checkedAt, httpStatus, faviconStatus, titleStatus, faviconUrl: faviconUrl ?? site.faviconUrl });
      store.linkChecks.unshift({ id: randomUUID(), linkId: id, checkedAt, httpStatus, faviconStatus, titleStatus, note });
      accepted?.add(id);
      count++;
    }
    return count;
  });
}

export async function getSettings() {
  const store = await getStore();
  return store.settings;
}

export async function getGroupedCategories(): Promise<CategoryWithLinks[]> {
  const store = await getStore();
  return store.categories.map((category) => ({
    ...category,
    links: sortLinks(store.links.filter((link) => link.categoryId === category.id))
  }));
}

export async function getCategoryBySlug(slug: string) {
  const grouped = await getGroupedCategories();
  return grouped.find((category) => category.slug === slug) ?? null;
}

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const store = await getStore();
  return {
    categoryCount: store.categories.length,
    linkCount: store.links.length,
    featuredCount: store.links.filter((link) => link.featured).length,
    brokenCount: store.links.filter((link) => link.status === "broken").length,
    importBatchCount: store.importBatches.length,
    tagCount: 0,
    collectionCount: 0,
    savedViewCount: 0,
    queuedJobCount: 0,
    runningJobCount: 0,
    failedJobCount: 0
  };
}

function categoryFields(input: CreateCategoryInput, categories: CategoryRecord[], id?: string) {
  const name = input.name.trim();
  const current = categories.find(category => category.id === id);
  const others = categories.filter(category => category.id !== id);
  if (id && !current) throw new Error("Category not found");
  if (!name) throw new Error("Category name is required");
  if (others.some(category => category.name.trim().toLowerCase() === name.toLowerCase())) {
    throw new Error("Duplicate category");
  }
  const slugs = new Set(others.map(category => category.slug));
  const requested = input.slug?.trim();
  const slug = requested ? slugify(requested) : current?.slug || resolveUniqueSlug(name, slugs);
  if (!slug) throw new Error("Invalid category slug");
  if (requested && slugs.has(slug)) throw new Error("Duplicate category slug");
  return {
    name,
    slug,
    description: input.description,
    icon: resolveCategoryIcon(input.icon, slug),
    sortOrder: input.sortOrder
  };
}

export async function createCategory(input: CreateCategoryInput) {
  if (readStorageMode() === "database") {
    return prisma.$transaction(async tx => {
      const data = categoryFields(input, await tx.category.findMany());
      return tx.category.create({ data });
    }, { isolationLevel: "Serializable" });
  }

  return mutateLocalStore((store) => {
    const category = { id: randomUUID(), ...categoryFields(input, store.categories) };
    store.categories = sortCategories([...store.categories, category]);
    return category;
  });
}

export async function updateCategory(input: UpdateCategoryInput) {
  if (readStorageMode() === "database") {
    return prisma.$transaction(async tx => {
      const data = categoryFields(input, await tx.category.findMany(), input.id);
      return tx.category.update({ where: { id: input.id }, data });
    }, { isolationLevel: "Serializable" });
  }

  return mutateLocalStore((store) => {
    const category = { id: input.id, ...categoryFields(input, store.categories, input.id) };
    store.categories = sortCategories(store.categories.map(item => item.id === input.id ? category : item));
    return category;
  });
}

export async function deleteCategory(id: string) {
  if (readStorageMode() === "database") {
    // Even when the browser is stale, never let the schema's cascade remove links.
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Category" WHERE id = ${id} FOR UPDATE`;
      if (await tx.link.count({ where: { categoryId: id } })) throw new Error("Category is not empty");
      const category = await tx.category.findUniqueOrThrow({ where: { id } });
      await trashRecords({ categories: [category], links: [], linkChecks: [], linkMetadata: [] });
      await tx.category.delete({ where: { id } });
    });
    return;
  }

  await mutateLocalStore(async (store) => {
    if (store.links.some(link => link.categoryId === id)) throw new Error("Category is not empty");
    if (!store.categories.some(category => category.id === id)) throw new Error("Category not found");
    await trashRecords({ categories: store.categories.filter(c => c.id === id), links: [], linkChecks: [], linkMetadata: [] });
    store.categories = store.categories.filter(category => category.id !== id);
  });
}

// An omitted field (old editor/bookmark import) is different from clearing it.
function presentationPatch(input: LinkPresentation) {
  const patch: LinkPresentation = {};
  if (input.illustration !== undefined) {
    if (input.illustration && !isIllustrationId(input.illustration)) throw new Error("Invalid illustration");
    patch.illustration = input.illustration || null;
  }
  if (input.titleEn !== undefined) patch.titleEn = input.titleEn?.trim() || null;
  if (input.descriptionEn !== undefined) patch.descriptionEn = input.descriptionEn?.trim() || null;
  if (input.coverUrl !== undefined) {
    patch.coverUrl = normalizeCoverUrl(input.coverUrl ?? "");
    if (input.coverUrl?.trim() && !patch.coverUrl) throw new Error("Invalid cover");
  }
  return patch;
}

function editorFields(input: CreateLinkInput) {
  const url = normalizeWebsiteUrl(input.url);
  if (!input.categoryId) throw new Error("Missing category");
  if (!url) throw new Error("Invalid URL");
  if (input.title.length > 200 || (input.titleEn?.length ?? 0) > 200) throw new Error("Title too long");
  if (input.description.length > 2000 || (input.descriptionEn?.length ?? 0) > 2000) throw new Error("Description too long");
  if (!Number.isInteger(input.sortOrder) || Math.abs(input.sortOrder) > 2147483647) throw new Error("Invalid order");

  const link = createNormalizedLink({ ...input, title: input.title.trim() || getDomain(url), url });
  return {
    title: link.title,
    description: link.description,
    ...presentationPatch(input),
    url,
    categoryId: link.categoryId,
    icon: link.icon,
    iconMode: link.iconMode,
    iconUrl: link.iconUrl,
    normalizedDomain: link.normalizedDomain,
    displayChipPrimary: link.displayChipPrimary,
    displayChipSecondary: link.displayChipSecondary,
    sortOrder: link.sortOrder,
    featured: link.featured
  };
}

function checkDuplicate(links: Array<{ url: string }>, url: string) {
  if (links.some(link => normalizeWebsiteUrl(link.url) === url)) throw new Error("Duplicate URL");
}

async function checkDatabaseUrl(tx: Prisma.TransactionClient, url: string) {
  // Imports can intentionally keep duplicates, so do not impose a global unique
  // constraint. Serialize concurrent editor saves for just this canonical URL.
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${url}))`;
  const candidates = await tx.link.findMany({
    where: { normalizedDomain: { in: [getDomain(url), ""] } },
    select: { url: true }
  });
  checkDuplicate(candidates, url);
}

export async function createLink(input: CreateLinkInput) {
  const fields = editorFields(input);
  if (readStorageMode() === "database") {
    return prisma.$transaction(async tx => {
      await checkDatabaseUrl(tx, fields.url);
      return tx.link.create({ data: { ...fields, faviconUrl: getFaviconFallback(fields.url) } });
    });
  }

  return mutateLocalStore((store) => {
    if (!store.categories.some(category => category.id === fields.categoryId)) throw new Error("Missing category");
    checkDuplicate(store.links, fields.url);
    const link = { ...createNormalizedLink(fields), id: randomUUID() };
    store.links = sortLinks([...store.links, link]);
    return link;
  });
}

export async function updateLink(input: UpdateLinkInput) {
  const fields = editorFields(input);
  const reset = {
    status: "unknown" as const,
    lastCheckedAt: null,
    httpStatus: null,
    faviconStatus: "idle" as const,
    titleStatus: "idle" as const,
    faviconUrl: getFaviconFallback(fields.url)
  };

  if (readStorageMode() === "database") {
    return prisma.$transaction(async tx => {
      const [existing] = await tx.$queryRaw<Array<{ url: string }>>`SELECT url FROM "Link" WHERE id = ${input.id} FOR UPDATE`;
      if (!existing) throw new Error("Link not found");
      const urlChanged = normalizeWebsiteUrl(existing.url) !== fields.url;
      if (urlChanged) await checkDatabaseUrl(tx, fields.url);
      await tx.link.update({ where: { id: input.id }, data: urlChanged ? { ...fields, ...reset } : fields });
      if (urlChanged) {
        await tx.linkMetadata.deleteMany({ where: { linkId: input.id } });
        await tx.linkCheck.deleteMany({ where: { linkId: input.id } });
      }
      return { id: input.id, urlChanged };
    });
  }

  return mutateLocalStore((store) => {
    if (!store.categories.some(category => category.id === fields.categoryId)) throw new Error("Missing category");
    const link = store.links.find(item => item.id === input.id);
    if (!link) throw new Error("Link not found");
    const urlChanged = normalizeWebsiteUrl(link.url) !== fields.url;
    if (urlChanged) {
      checkDuplicate(store.links, fields.url);
      store.linkMetadata = store.linkMetadata.filter(record => record.linkId !== input.id);
      store.linkChecks = store.linkChecks.filter(record => record.linkId !== input.id);
    }
    Object.assign(link, fields, urlChanged ? reset : {}, { updatedAt: nowIso() });
    store.links = sortLinks(store.links);
    return { id: input.id, urlChanged };
  });
}

type CategoryRank = { id: string; name: string; slug: string; sortOrder: number };
type SiteRank = { id: string; title: string; normalizedDomain: string; sortOrder: number; categoryId: string; featured: boolean };

function categoryRow(c: CategoryRank): OrderRow {
  return { id: c.id, label: c.name, detail: c.slug, sortOrder: c.sortOrder };
}
function siteRow(s: SiteRank): OrderRow {
  return { id: s.id, label: s.title, detail: s.normalizedDomain, sortOrder: s.sortOrder, categoryId: s.categoryId, featured: s.featured };
}

function fileOrder(store: DirectoryStore, scope: OrderScope) {
  return scope.kind === "categories" ? store.categories.map(categoryRow) : store.links.map(siteRow);
}

async function databaseOrder(tx: Prisma.TransactionClient, scope: OrderScope) {
  if (scope.kind === "categories") {
    return (await tx.category.findMany({ select: { id: true, name: true, slug: true, sortOrder: true } })).map(categoryRow);
  }
  return (await tx.link.findMany({ select: {
    id: true, title: true, normalizedDomain: true, sortOrder: true, categoryId: true, featured: true
  } })).map(siteRow);
}

export async function getOrderSheet(scope: OrderScope) {
  checkScope(scope);
  return orderSheet(scope, readStorageMode() === "database"
    ? await databaseOrder(prisma, scope) : fileOrder(await readLocalStore(), scope));
}

export async function reorderDirectory(edit: OrderEdit) {
  checkScope(edit.scope);
  if (readStorageMode() === "database") {
    return prisma.$transaction(async tx => {
      const { changes, undo } = planOrder(edit, await databaseOrder(tx, edit.scope));
      // Keep editorial timestamps intact. Reordering is not a content edit.
      const json = JSON.stringify(changes);
      const count = edit.scope.kind === "categories"
        ? await tx.$executeRaw`UPDATE "Category" AS c SET "sortOrder" = r."sortOrder"
            FROM jsonb_to_recordset(${json}::jsonb) AS r(id text, "sortOrder" int) WHERE c.id = r.id`
        : await tx.$executeRaw`UPDATE "Link" AS l SET "sortOrder" = r."sortOrder"
            FROM jsonb_to_recordset(${json}::jsonb) AS r(id text, "sortOrder" int) WHERE l.id = r.id`;
      if (count !== changes.length) throw new Error("Order changed");
      return undo;
    }, { isolationLevel: "Serializable" });
  }
  return mutateLocalStore(store => {
    const { changes, undo } = planOrder(edit, fileOrder(store, edit.scope));
    const ranks = new Map(changes.map(row => [row.id, row.sortOrder]));
    for (const item of edit.scope.kind === "categories" ? store.categories : store.links) {
      item.sortOrder = ranks.get(item.id) ?? item.sortOrder;
    }
    return undo;
  });
}

// Both the forward and inverse actions compare only the field being changed.
// Edits to titles or illustrations are never lost in an undo.
export async function applySiteEdit(edit: SiteEdit) {
  checkSiteEdit(edit);
  const { field, changes } = edit;
  if (readStorageMode() === "database") {
    return prisma.$transaction(async tx => {
      for (const { id, before, after } of [...changes].sort((a, b) => a.id.localeCompare(b.id))) {
        const updated = field === "featured"
          ? await tx.link.updateMany({ where: { id, featured: Boolean(before) }, data: { featured: Boolean(after) } })
          : await tx.link.updateMany({ where: { id, categoryId: String(before) }, data: { categoryId: String(after) } });
        if (updated.count !== 1) throw new Error("Site changed");
      }
    });
  }
  return mutateLocalStore(store => {
    const items = new Map(store.links.map(link => [link.id, link]));
    const categories = new Set(store.categories.map(category => category.id));
    const updatedAt = nowIso();
    for (const { id, before, after } of changes) {
      if (field === "categoryId" && !categories.has(String(after))) throw new Error("Missing category");
      const site = items.get(id);
      if (!site || site[field] !== before) throw new Error("Site changed");
      Object.assign(site, { [field]: after, updatedAt });
    }
  });
}

// Only the live snapshot determines what visitors lose. Missing sites in an
// older guide cannot count as alternatives to the last working reference.
export async function reviewLinkRemoval(ids: string[]) {
  const selected = new Set(ids);
  const [entries, links] = await Promise.all([getGuideArchive(), getLinkRecords()]);
  const existing = new Set(links.filter(link => toSafeHttpUrl(link.url)).map(link => link.id));
  const affected = entries.flatMap(({ live }) => {
    if (!live?.published) return [];
    const visible = live.items.filter(item => existing.has(item.linkId));
    const remaining = visible.filter(item => !selected.has(item.linkId)).length;
    if (remaining === visible.length) return [];
    return [{ id: live.id, title: live.title, titleEn: live.titleEn, remaining, updatedAt: live.updatedAt }];
  });
  const sites = links.filter(link => selected.has(link.id)).map(({ id, url, title }) => ({ id, url, title }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const revision = createHash("sha256").update(JSON.stringify({ affected, sites })).digest("hex");
  return { affected, revision, sites: sites.map(site => site.title || site.url) };
}

export async function bulkDeleteLinks(ids: string[], revision: string) {
  const selected = new Set(ids);
  return withGuideWrite(async () => {
    const review = await reviewLinkRemoval(ids);
    if (review.revision !== revision || review.sites.length !== selected.size ||
        review.affected.some(guide => !guide.remaining)) return review;

    if (readStorageMode() === "database") {
      await prisma.$transaction(async tx => {
        const where = { id: { in: ids } };
        const related = { linkId: { in: ids } };
        const links = await tx.link.findMany({ where });
        if (links.length !== selected.size) throw new Error("Selection changed");
        const data = serializePrismaStore({
          links, categories: await tx.category.findMany({ where: { links: { some: where } } }),
          linkChecks: await tx.linkCheck.findMany({ where: related }),
          linkMetadata: await tx.linkMetadata.findMany({ where: related }), importBatches: [], settings: null
        });
        await trashRecords({ ...data, ...await readRelations(tx, ids) });
        await tx.link.deleteMany({ where });
      }, { isolationLevel: "Serializable" });
    } else {
      await mutateLocalStore(async (store) => {
        const links = store.links.filter(link => selected.has(link.id));
        if (links.length !== selected.size) throw new Error("Selection changed");
        await trashRecords({ ...store, links });
        store.links = store.links.filter((link) => !selected.has(link.id));
        store.linkChecks = store.linkChecks.filter((check) => !selected.has(check.linkId));
        store.linkMetadata = store.linkMetadata.filter((record) => !selected.has(record.linkId));
      });
    }
    return null;
  });
}

export async function upsertLocalLinkMetadataRecord(
  record: LinkMetadataRecord,
  sourceUrl: string,
  resolvedFaviconUrl?: string | null
) {
  await mutateLocalStore((store) => {
    // A fetch that finished after a URL edit or deletion is stale.
    if (!store.links.some(link => link.id === record.linkId && link.url === sourceUrl)) return;
    const nextRecord = ensureLinkMetadataRecord(record);
    const existingIndex = store.linkMetadata.findIndex((item) => item.linkId === nextRecord.linkId);

    if (existingIndex >= 0) {
      // Like the database update, retain the last usable page details on a failed fetch.
      store.linkMetadata[existingIndex] = nextRecord.fetchStatus === "error" ? {
        ...store.linkMetadata[existingIndex], fetchStatus: "error",
        lastFetchedAt: nextRecord.lastFetchedAt, lastError: nextRecord.lastError
      } : nextRecord;
    } else {
      store.linkMetadata.push(nextRecord);
    }

    store.linkMetadata = sortLinkMetadataRecords(store.linkMetadata);

    if (resolvedFaviconUrl) {
      const updatedAt = nowIso();
      store.links = sortLinks(
        store.links.map((link) =>
          link.id === nextRecord.linkId
            ? {
                ...link,
                faviconUrl: resolvedFaviconUrl,
                updatedAt
              }
            : link
        )
      );
    }
  });
}

function importFields(item: ImportPreviewItem) {
  return {
    ...presentationPatch(item),
    ...(item.displayChipPrimary !== undefined && { displayChipPrimary: item.displayChipPrimary }),
    ...(item.displayChipSecondary !== undefined && { displayChipSecondary: item.displayChipSecondary }),
    ...(item.featured !== undefined && { featured: item.featured })
  };
}

function importLink(item: ImportPreviewItem, categoryId: string) {
  return createNormalizedLink({
    title: item.title,
    url: item.url,
    description: item.description,
    icon: item.icon,
    displayChipPrimary: null,
    displayChipSecondary: null,
    categoryId,
    featured: false,
    sortOrder: item.sortOrder,
    ...importFields(item)
  });
}

export async function importLinksBatch(input: ImportLinksBatchInput) {
  const storageMode = readStorageMode();

  if (storageMode === "database") {
    return prisma.$transaction(async (tx) => {
      const [existingCategories, existingLinks] = await Promise.all([tx.category.findMany(), tx.link.findMany()]);
      const categoriesById = new Map(existingCategories.map((category) => [category.id, category]));
      const categoriesByName = new Map(existingCategories.map((category) => [category.name.toLowerCase(), category]));
      const usedSlugs = new Set(existingCategories.map((category) => category.slug));
      const linksByUrl = new Map(existingLinks.map((link) => [normalizeWebsiteUrl(link.url), link]));
      let nextSortOrder = existingCategories.length ? Math.max(...existingCategories.map((category) => category.sortOrder)) + 1 : 1;
      let importedCount = 0;
      let skippedCount = 0;
      const importedLinkIds: string[] = [];

      const ensureCategoryId = async (sourceCategory: string) => {
        const target = resolveImportTarget(input.mappings[sourceCategory], sourceCategory);

        if (target.mode === "existing" && target.categoryId && categoriesById.has(target.categoryId)) {
          return target.categoryId;
        }

        const categoryName = (target.categoryName || sourceCategory).trim() || "Imported";
        const existing = categoriesByName.get(categoryName.toLowerCase());
        if (existing) {
          return existing.id;
        }

        const slug = resolveUniqueSlug(categoryName, usedSlugs);
        const created = await tx.category.create({
          data: {
            name: categoryName,
            slug,
            description: `Imported from ${input.sourceType}`,
            icon: resolveCategoryIcon(undefined, slug),
            sortOrder: nextSortOrder++
          }
        });

        categoriesById.set(created.id, created);
        categoriesByName.set(created.name.toLowerCase(), created);
        return created.id;
      };

      for (const item of input.items) {
        const urlKey = normalizeWebsiteUrl(item.url);
        const existing = linksByUrl.get(urlKey);

        if (existing && input.conflictMode === "skip") {
          skippedCount += 1;
          continue;
        }

        const categoryId = await ensureCategoryId(item.sourceCategory);
        const normalized = importLink(item, categoryId);
        if (existing && input.conflictMode === "overwrite") {
          const updated = await tx.link.update({
            where: { id: existing.id },
            data: {
              title: normalized.title,
              description: normalized.description,
              icon: normalized.icon,
              iconMode: normalized.iconMode,
              iconUrl: normalized.iconUrl,
              faviconUrl: normalized.faviconUrl,
              normalizedDomain: normalized.normalizedDomain,
              categoryId: normalized.categoryId,
              ...importFields(item),
              sortOrder: normalized.sortOrder,
              status: existing.status,
              lastCheckedAt: existing.lastCheckedAt,
              httpStatus: existing.httpStatus,
              faviconStatus: existing.faviconStatus,
              titleStatus: existing.titleStatus
            }
          });

          linksByUrl.set(urlKey, updated);
          importedLinkIds.push(updated.id);
          importedCount += 1;
          continue;
        }

        const created = await tx.link.create({
          data: {
            title: normalized.title,
            url: normalized.url,
            description: normalized.description,
            icon: normalized.icon,
            iconMode: normalized.iconMode,
            iconUrl: normalized.iconUrl,
            faviconUrl: normalized.faviconUrl,
            normalizedDomain: normalized.normalizedDomain,
            status: normalized.status,
            lastCheckedAt: null,
            httpStatus: null,
            faviconStatus: normalized.faviconStatus,
            titleStatus: normalized.titleStatus,
            categoryId: normalized.categoryId,
            ...importFields(item),
            sortOrder: normalized.sortOrder
          }
        });

        linksByUrl.set(urlKey, created);
        importedLinkIds.push(created.id);
        importedCount += 1;
      }

      const batch = await tx.importBatch.create({
        data: {
          sourceType: input.sourceType,
          filename: input.filename,
          itemCount: input.items.length,
          importedCount,
          skippedCount
        }
      });

      return {
        batch,
        importedLinkIds
      };
    });
  }

  return mutateLocalStore((store) => {
    const categoriesById = new Map(store.categories.map((category) => [category.id, category]));
    const categoriesByName = new Map(store.categories.map((category) => [category.name.toLowerCase(), category]));
    const usedSlugs = new Set(store.categories.map((category) => category.slug));
    let nextSortOrder = store.categories.length ? Math.max(...store.categories.map((category) => category.sortOrder)) + 1 : 1;
    let importedCount = 0;
    let skippedCount = 0;
    const importedLinkIds: string[] = [];

    const ensureCategoryId = (sourceCategory: string) => {
      const target = resolveImportTarget(input.mappings[sourceCategory], sourceCategory);

      if (target.mode === "existing" && target.categoryId && categoriesById.has(target.categoryId)) {
        return target.categoryId;
      }

      const categoryName = (target.categoryName || sourceCategory).trim() || "Imported";
      const existing = categoriesByName.get(categoryName.toLowerCase());
      if (existing) {
        return existing.id;
      }

      const created: CategoryRecord = ensureCategoryRecord({
        id: randomUUID(),
        name: categoryName,
        slug: resolveUniqueSlug(categoryName, usedSlugs),
        description: `Imported from ${input.sourceType}`,
        sortOrder: nextSortOrder++
      });

      store.categories.push(created);
      categoriesById.set(created.id, created);
      categoriesByName.set(created.name.toLowerCase(), created);
      return created.id;
    };

    const byUrl = new Map(store.links.map((link, index) => [normalizeWebsiteUrl(link.url), index]));
    for (const item of input.items) {
      const urlKey = normalizeWebsiteUrl(item.url);
      const existingIndex = byUrl.get(urlKey) ?? -1;

      if (existingIndex >= 0 && input.conflictMode === "skip") {
        skippedCount += 1;
        continue;
      }

      const categoryId = ensureCategoryId(item.sourceCategory);
      const normalized = importLink(item, categoryId);
      if (existingIndex >= 0 && input.conflictMode === "overwrite") {
        const existing = store.links[existingIndex];
        store.links[existingIndex] = {
          ...existing,
          ...importFields(item),
          title: normalized.title,
          description: normalized.description,
          icon: normalized.icon,
          iconMode: normalized.iconMode,
          iconUrl: normalized.iconUrl,
          faviconUrl: normalized.faviconUrl,
          normalizedDomain: normalized.normalizedDomain,
          categoryId: normalized.categoryId,
          sortOrder: normalized.sortOrder,
          updatedAt: nowIso()
        };
        importedLinkIds.push(existing.id);
        importedCount += 1;
        continue;
      }

      const createdId = randomUUID();
      store.links.push({
        ...normalized,
        id: createdId
      });
      byUrl.set(urlKey, store.links.length - 1);
      importedLinkIds.push(createdId);
      importedCount += 1;
    }

    const batch = {
      id: randomUUID(),
      sourceType: input.sourceType,
      filename: input.filename,
      itemCount: input.items.length,
      importedCount,
      skippedCount,
      createdAt: nowIso()
    };

    store.categories = sortCategories(store.categories);
    store.links = sortLinks(store.links);
    store.importBatches = [batch, ...store.importBatches];

    return {
      batch,
      importedLinkIds
    };
  });
}

export async function updateSettings(input: UpdateSettingsInput) {
  const settings = ensureSettings({
    id: "singleton",
    ...input
  });
  const storageMode = readStorageMode();

  if (storageMode === "database") {
    await prisma.siteSettings.upsert({
      where: { id: "singleton" },
      create: settings,
      update: settings
    });
    return;
  }

  await mutateLocalStore((store) => {
    store.settings = ensureSettings(settings);
  });
}

// Archives contain directory content only. Provider credentials and auth
// settings are stored separately and are never part of the export.
export async function captureBackup(kind: BackupKind) {
  return withGuideWrite(async () => {
    const store = await getStore();
    const guides = await getGuideArchive();
    const relations = readStorageMode() === "database" ? await readRelations(prisma) : {};
    const key = await archive(kind, { ...store, guides, ...relations });
    return key;
  });
}

async function readRelations(tx: Prisma.TransactionClient, ids?: string[]) {
  const where = ids ? { linkId: { in: ids } } : undefined;
  const [tags, collections] = await Promise.all([
    tx.linkTag.findMany({ where, select: { linkId: true, tagId: true } }),
    tx.collectionLink.findMany({ where, select: { linkId: true, collectionId: true, sortOrder: true } })
  ]);
  return { tags, collections };
}

async function activeDirectory(tx: Prisma.TransactionClient) {
  return {
    categories: await tx.category.findMany(),
    links: await tx.link.findMany({ select: { id: true, url: true } })
  };
}

export async function previewRecovery(key: string) {
  const info = archiveInfo(key);
  const data = await readArchive(key);
  const live = readStorageMode() === "database" ? await activeDirectory(prisma) : await readLocalStore();
  return recoveryPlan(data, live, info.kind === "site").preview;
}

export async function restoreArchive(key: string, revision: string) {
  return withGuideWrite(async () => {
    const info = archiveInfo(key);
    const data = await readArchive(key);
    function prepared(live: Parameters<typeof recoveryPlan>[1]) {
      const plan = recoveryPlan(data, live, info.kind === "site");
      const { categories, links, preview } = plan;
      if (revision !== preview.revision || !(categories.length || links.length)) throw new Error("Recovery changed");
      const ids = new Set(links.map(r => r.id));
      const belongs = (r: { linkId: string }) => ids.has(r.linkId);
      return {
        categories, links, checks: data.linkChecks.filter(belongs),
        metadata: data.linkMetadata.filter(belongs).map(m => m.fetchStatus === "queued" ? { ...m, fetchStatus: "idle" as const } : m),
        tags: data.tags?.filter(belongs) ?? [], collections: data.collections?.filter(belongs) ?? []
      };
    }

    if (readStorageMode() === "database") {
      await prisma.$transaction(async tx => {
        const { categories, links, checks, metadata, tags, collections } = prepared(await activeDirectory(tx));
        for (const url of links.map(s => normalizeWebsiteUrl(s.url)).sort()) await checkDatabaseUrl(tx, url);
        if (categories.length) await tx.category.createMany({ data: categories });
        if (links.length) await tx.link.createMany({ data: links });
        if (checks.length) await tx.linkCheck.createMany({ data: checks });
        if (metadata.length) await tx.linkMetadata.createMany({ data: metadata });
        if (tags.length) {
          const valid = new Set((await tx.tag.findMany({ select: { id: true } })).map(t => t.id));
          const rows = tags.filter(t => valid.has(t.tagId));
          if (rows.length) await tx.linkTag.createMany({ data: rows });
        }
        if (collections.length) {
          const valid = new Set((await tx.collection.findMany({ select: { id: true } })).map(c => c.id));
          const rows = collections.filter(c => valid.has(c.collectionId));
          if (rows.length) await tx.collectionLink.createMany({ data: rows });
        }
      }, { isolationLevel: "Serializable", timeout: 30000 });
    } else {
      await mutateLocalStore(store => {
        const { categories, links, checks, metadata } = prepared(store);
        store.categories.push(...categories);
        store.links.push(...links);
        store.linkChecks.push(...checks);
        store.linkMetadata.push(...metadata);
      });
    }
    // Never report a committed restore as failed because cleanup was interrupted.
    if (info.expires) await forgetArchive(key).catch(() => undefined);
  });
}
