export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { validateRuntimeSecrets } = await import("./lib/auth-env");
    try {
      validateRuntimeSecrets();
    } catch (error) {
      // Standalone Next.js can keep its port open after a failed register hook.
      // Make an invalid deployment fail visibly to the process supervisor.
      console.error(error instanceof Error ? error.message : "Invalid authentication settings.");
      process.exit(1);
    }
    const { startPatrol } = await import("./lib/patrol");
    startPatrol();
    const { startBackups } = await import("./lib/recovery");
    startBackups();
    const { startGeoUpdates } = await import("./lib/geo-update");
    startGeoUpdates();
  }
}
