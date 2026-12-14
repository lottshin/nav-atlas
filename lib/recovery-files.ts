import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { DirectoryStore } from "./types";
import type { GuideEntry } from "./guides";
import { getStorageMode } from "./env";
import { writeFileAtomic } from "./atomic-fs";

export type BackupKind = "daily" | "manual" | "import";
export type ArchiveKind = BackupKind | "site" | "category";
export type RecoveryData = Pick<DirectoryStore, "categories" | "links" | "linkChecks" | "linkMetadata"> &
  Partial<Pick<DirectoryStore, "settings" | "importBatches">> & {
    guides?: GuideEntry[];
    tags?: { linkId: string; tagId: string }[];
    collections?: { linkId: string; collectionId: string; sortOrder: number }[];
  };

export const day = 86400000;
const root = () => path.join(process.cwd(), "data", "recovery", getStorageMode());
const pattern = /^(site|category|daily|manual|import)-(\d{13})-(\d+)-(\d+)-(\d+)-([a-f0-9]{32})$/;

export function archiveInfo(key: string) {
  const parsed = typeof key === "string" && key.match(pattern);
  if (!parsed) throw new Error("Invalid archive");
  const kind = parsed[1] as ArchiveKind;
  const created = Number(parsed[2]);
  return { key, kind, created, sites: Number(parsed[3]), categories: Number(parsed[4]), guides: Number(parsed[5]),
    expires: kind === "site" || kind === "category" ? created + 30 * day : null };
}

function file(key: string) {
  archiveInfo(key);
  return path.join(root(), key + ".json");
}

export async function listArchives() {
  let names: string[];
  try { names = await fs.readdir(root()); }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  return names.filter(name => name.endsWith(".json") && pattern.test(name.slice(0,-5)))
    .map(name => archiveInfo(name.slice(0,-5))).sort((a,b) => b.created - a.created);
}

export async function archive(kind: ArchiveKind, data: RecoveryData) {
  const trash = kind === "site" || kind === "category";
  const identity = trash ? revisionOf(trashIdentity(data)).slice(0, 32) : randomUUID().replaceAll("-", "");
  const key = [kind, Date.now(), data.links.length, data.categories.length, data.guides?.length ?? 0,
    identity].join("-");
  await writeFileAtomic(file(key), JSON.stringify({ version: 1, key, ...data }), "utf8");
  return key;
}

export async function readArchive(key: string): Promise<RecoveryData> {
  const info = archiveInfo(key);
  if (info.expires && info.expires <= Date.now()) throw new Error("Expired archive");
  const raw = JSON.parse(await fs.readFile(file(key), "utf8"));
  if (raw.version !== 1 || raw.key !== key || !Array.isArray(raw.links) || !Array.isArray(raw.categories)
    || raw.links.length !== info.sites || raw.categories.length !== info.categories) throw new Error("Invalid archive");
  return raw;
}

export async function forgetArchive(key: string) {
  await fs.unlink(file(key));
}

// The caller holds the directory write lock. Commit all recovery files before
// deleting any records, so even a full disk cannot silently lose a site.
export async function trashRecords(data: RecoveryData) {
  // Restoring from a backup can leave an older trash copy of the same ID.
  // Never let it resurface after the more recent deletion is purged.
  const previous = await listArchives();
  async function write(kind: "site" | "category", record: RecoveryData) {
    const key = await archive(kind, record);
    for (const old of previous) {
      if (old.kind === kind && old.key !== key && old.key.endsWith(key.slice(-32))) {
        await fs.rm(file(old.key), { force: true });
      }
    }
  }
  if (!data.links.length) return write("category", data);
  for (const link of data.links) {
    const belongs = (row: { linkId: string }) => row.linkId === link.id;
    await write("site", {
      categories: data.categories.filter(c => c.id === link.categoryId), links: [link],
      linkMetadata: data.linkMetadata.filter(belongs), linkChecks: data.linkChecks.filter(belongs),
      tags: data.tags?.filter(belongs), collections: data.collections?.filter(belongs)
    });
  }
}

export async function trimArchives() {
  const items = await listArchives();
  const expired = items.filter(item => item.expires && item.expires <= Date.now());
  for (const [kind, keep] of [["daily", 14], ["import", 10]] as const) {
    expired.push(...items.filter(item => item.kind === kind).slice(keep));
  }
  for (const item of expired) await fs.rm(file(item.key), { force: true });
}

export function trashIdentity(data: RecoveryData) {
  return data.links.length ? "site:" + data.links[0].id : "category:" + data.categories[0].id;
}

export function revisionOf(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
