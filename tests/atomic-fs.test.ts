import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { writeFileAtomic } from "@/lib/atomic-fs";

describe("atomic-fs", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
  });

  it("creates, overwrites, and leaves no leftover temp files", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "nav-atlas-atomic-"));
    tempDirs.push(dir);

    const target = path.join(dir, "nested", "store.json");
    await writeFileAtomic(target, JSON.stringify({ step: 1 }));
    await writeFileAtomic(target, JSON.stringify({ step: 2 }));

    const content = JSON.parse(await fs.readFile(target, "utf8")) as { step: number };
    expect(content.step).toBe(2);
    if (process.platform !== "win32") expect((await fs.stat(target)).mode & 0o077).toBe(0);

    const entries = await fs.readdir(path.dirname(target));
    expect(entries).toEqual(["store.json"]);
  });

  it("supports binary payloads", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "nav-atlas-atomic-bin-"));
    tempDirs.push(dir);

    const target = path.join(dir, "icon.bin");
    const payload = Uint8Array.from([0x89, 0x50, 0x4e, 0x47]);
    await writeFileAtomic(target, payload);

    const readBack = await fs.readFile(target);
    expect([...readBack]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });
});
