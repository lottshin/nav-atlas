import { NextResponse } from "next/server";

import { isAuthorizedJob } from "@/lib/auth-env";
import { cleanupFaviconCache } from "@/lib/favicon-cache";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isAuthorizedJob(request)) {
    return NextResponse.json(
      {
        ok: false,
        message: "Unauthorized cleanup invocation."
      },
      { status: 401 }
    );
  }

  const summary = await cleanupFaviconCache();

  return NextResponse.json({
    ok: true,
    ranAt: new Date().toISOString(),
    summary
  });
}
