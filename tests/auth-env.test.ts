import { afterEach, describe, expect, it, vi } from "vitest";

import { isAuthorizedJob, safeEqualSecret, sessionKey, validateRuntimeSecrets } from "@/lib/auth-env";
import { loginBudget } from "@/lib/login-limit";

afterEach(() => vi.unstubAllEnvs());

it("rejects example or shared production keys and retires sessions on rotation", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_PHASE", "");
  vi.stubEnv("ADMIN_USERNAME", "editor");
  vi.stubEnv("ADMIN_PASSWORD", "unique-local-test-password");
  vi.stubEnv("AUTH_SECRET", "replace-this-with-a-long-random-string");
  vi.stubEnv("JOB_RUNNER_SECRET", "");
  expect(validateRuntimeSecrets).toThrow(/AUTH_SECRET/);
  vi.stubEnv("AUTH_SECRET", "s".repeat(42));
  expect(validateRuntimeSecrets).not.toThrow();
  const key = sessionKey();
  vi.stubEnv("ADMIN_PASSWORD", "different-private-test-password");
  expect(sessionKey()).not.toBe(key);
  vi.stubEnv("JOB_RUNNER_SECRET", "s".repeat(42));
  expect(validateRuntimeSecrets).toThrow(/JOB_RUNNER_SECRET/);
  vi.stubEnv("ADMIN_PASSWORD", "change-me");
  expect(validateRuntimeSecrets).toThrow(/ADMIN_PASSWORD/);
});

it("keeps jobs disabled without configuration, even in development", () => {
  const key = "j".repeat(42);
  const request = (headers: Record<string,string>) => new Request("https://example.test/", { headers });
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("JOB_RUNNER_SECRET", "");
  expect(isAuthorizedJob(request({}))).toBe(false);
  vi.stubEnv("JOB_RUNNER_SECRET", key);
  expect(isAuthorizedJob(request({ authorization: key }))).toBe(false);
  expect(isAuthorizedJob(request({ authorization: "Bearer " + key }))).toBe(true);
  expect(isAuthorizedJob(request({ "x-job-runner-secret": key }))).toBe(true);
});

it("only separates login budgets behind a configured proxy and expires the limit", () => {
  const first = new Headers({ "x-real-ip": "192.0.2.50" });
  const second = new Headers({ "x-real-ip": "192.0.2.51" });
  for (const trusted of [false, true]) {
    vi.stubEnv("NAV_TRUST_PROXY", String(trusted));
    for (let i = 0; i < 8; i++) loginBudget(first, 0).record(false);
    expect(loginBudget(first, 1).limited).toBe(true);
    expect(loginBudget(second, 1).limited).toBe(!trusted);
    expect(loginBudget(first, 60001).limited).toBe(false);
  }
});

describe("safeEqualSecret", () => {
  it("matches identical secrets and rejects mismatches or missing values", () => {
    expect(safeEqualSecret("super-secret-value", "super-secret-value")).toBe(true);
    expect(safeEqualSecret("super-secret-valuX", "super-secret-value")).toBe(false);
    expect(safeEqualSecret("short", "much-longer-secret")).toBe(false);
    expect(safeEqualSecret("", "secret")).toBe(false);
    expect(safeEqualSecret(null, "secret")).toBe(false);
    expect(safeEqualSecret(undefined, "secret")).toBe(false);
  });
});
