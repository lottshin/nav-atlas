import { isIP } from "node:net";

type Bucket = { failures: number; until: number };
const windowMs = 60_000;
const maxBuckets = 2048;

// All entry points to the Credentials provider share this single-instance budget.
const runtime = globalThis as typeof globalThis & { navLoginFailures?: Map<string, Bucket> };
const failures = runtime.navLoginFailures ??= new Map<string, Bucket>();

export function loginBudget(headers: Headers, now = Date.now()) {
  const ip = headers.get("x-real-ip")?.trim();
  const key = process.env.NAV_TRUST_PROXY === "true" && ip && isIP(ip) ? ip : "shared";
  if (failures.size >= maxBuckets) {
    for (const [k, item] of failures) if (now >= item.until) failures.delete(k);
  }
  const bucket = failures.get(key);
  if (bucket && now >= bucket.until) failures.delete(key);
  const current = failures.get(key);
  return {
    limited: current ? current.failures >= 8 : failures.size >= maxBuckets,
    record(success: boolean) {
      if (success) failures.delete(key);
      else if (current) current.failures++;
      else if (failures.size < maxBuckets) failures.set(key, { failures: 1, until: now + windowMs });
    }
  };
}
