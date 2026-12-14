import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import type { GuideEntry } from "./guides";

export const guideFile = path.join(process.cwd(), "data", "guides.json");
const state = globalThis as typeof globalThis & { navGuideWriteQueue?: Promise<void> };

// Keep publication and link removal ordered even across separately bundled actions.
export function withGuideWrite<T>(write: () => Promise<T>) {
  const operation = (state.navGuideWriteQueue ?? Promise.resolve()).then(write);
  state.navGuideWriteQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

export async function getGuideArchive(): Promise<GuideEntry[]> {
  try {
    const entries: GuideEntry[] = JSON.parse(await fs.readFile(guideFile, "utf8"));
    if (!Array.isArray(entries) || !entries.every(entry => entry.draft?.id && Array.isArray(entry.draft.items))) {
      throw new Error("Invalid guide archive");
    }
    return entries;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}
