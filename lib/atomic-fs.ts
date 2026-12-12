import "server-only";

import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

export async function writeFileAtomic(
  targetPath: string,
  data: string | Uint8Array,
  encoding?: BufferEncoding
): Promise<void> {
  const dir = path.dirname(targetPath);
  await fs.mkdir(dir, { recursive: true });

  const tmpPath = path.join(dir, `.${path.basename(targetPath)}.${process.pid}.${randomUUID()}.tmp`);

  try {
    if (typeof data === "string") {
      await fs.writeFile(tmpPath, data, encoding ?? "utf8");
    } else {
      await fs.writeFile(tmpPath, data);
    }

    await fs.rename(tmpPath, targetPath);
  } catch (error) {
    await fs.rm(tmpPath, { force: true }).catch(() => undefined);
    throw error;
  }
}
