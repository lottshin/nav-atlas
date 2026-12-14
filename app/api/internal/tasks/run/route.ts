import { NextResponse } from "next/server";

import { isAuthorizedJob } from "@/lib/auth-env";
import { getStorageMode, getTaskRunnerBatchLimit } from "@/lib/env";
import { runPendingJobs } from "@/lib/job-runner";

export async function POST(request: Request) {
  if (!isAuthorizedJob(request)) {
    return NextResponse.json({ ok: false, message: "Unauthorized runner invocation." }, { status: 401 });
  }

  if (getStorageMode() !== "database") {
    return NextResponse.json(
      {
        ok: false,
        message: "Task runner is only available in database mode."
      },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsedLimit = Number(searchParams.get("limit"));
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(Math.trunc(parsedLimit), 24) : getTaskRunnerBatchLimit();
  const summary = await runPendingJobs(limit);

  return NextResponse.json({
    ok: true,
    limit,
    attemptedAt: new Date().toISOString(),
    summary
  });
}
