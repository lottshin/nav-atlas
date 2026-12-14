import { NextResponse } from "next/server";

import { getGuideArchive } from "@/lib/guides";
import { auth } from "@/auth";
import { getStore } from "@/lib/repository";
import { archiveInfo, readArchive } from "@/lib/recovery-files";

export async function GET(request: Request) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const key = new URL(request.url).searchParams.get("backup");
  if (key !== null) {
    try {
      const { created, expires } = archiveInfo(key);
      if (expires) throw new Error("Not a backup");
      return NextResponse.json(await readArchive(key), { headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": 'attachment; filename="nav-atlas-' + created + '.json"'
      } });
    } catch {
      return NextResponse.json({ message: "Backup unavailable" }, { status: 404 });
    }
  }
  const [store, guides] = await Promise.all([getStore(), getGuideArchive()]);

  return new NextResponse(JSON.stringify({ ...store, guides }, null, 2), {
    status: 200,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="nav-atlas-export.json"'
    }
  });
}
