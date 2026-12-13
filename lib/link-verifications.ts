import "server-only";
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { writeFileAtomic } from "./atomic-fs";
import { getLinkRecords } from "./repository";
import type { Network, Observations, Verdict } from "./link-evidence";

const file = path.join(process.cwd(), "data", "link-verifications.json");
const state = globalThis as typeof globalThis & { atlasVerificationQueue?: Promise<void> };

export function verificationKey(site: { id: string; url: string }) {
  return createHash("sha256").update(JSON.stringify([site.id,site.url])).digest("hex");
}

export async function getVerifications(): Promise<Record<string, Observations>> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return {};
  }
}

export function saveVerification(id: string, key: string, network: Network, result: Verdict | "clear") {
  const write = (state.atlasVerificationQueue ?? Promise.resolve()).then(async () => {
    const sites = await getLinkRecords();
    const site = sites.find(item => item.id === id);
    if (!site || key !== verificationKey(site)) return false;
    const data = await getVerifications();
    const valid = new Set(sites.map(verificationKey));
    for (const old of Object.keys(data)) if (!valid.has(old)) delete data[old];
    const entry = data[key] ?? {};
    if (result === "clear") delete entry[network];
    else entry[network] = { result, at: new Date().toISOString() };
    if (entry.direct || entry.other) data[key] = entry;
    else delete data[key];
    await writeFileAtomic(file, JSON.stringify(data));
    return true;
  });
  state.atlasVerificationQueue = write.then(() => undefined, () => undefined);
  return write;
}
