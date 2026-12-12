import { NextResponse } from "next/server";

import { safeEqualSecret } from "@/lib/auth-env";
import { cleanupFaviconCache } from "@/lib/favicon-cache";

export const runtime = "nodejs";

function isAuthorized(request: Request) {
  const configuredSecret = process.env.JOB_RUNNER_SECRET?.trim();

  if (!configuredSecret) {
    return process.env.NODE_ENV !== "production";
  }

  const headerValue = request.headers.get("x-job-runner-secret")?.trim();
  const bearerValue = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();

  return safeEqualSecret(headerValue, configuredSecret) || safeEqualSecret(bearerValue, configuredSecret);
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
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
