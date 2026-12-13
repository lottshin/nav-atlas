import { NextResponse } from "next/server";

import { getGuideArchive } from "@/lib/guides";
import { auth } from "@/auth";
import { getStore } from "@/lib/repository";

export async function GET() {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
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
