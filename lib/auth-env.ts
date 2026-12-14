import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { isProductionBuild, requireEnv } from "@/lib/env";

const buildPlaceholders = {
  ADMIN_USERNAME: "__AUTH_ADMIN_USERNAME_BUILD__",
  ADMIN_PASSWORD: "__AUTH_ADMIN_PASSWORD_BUILD__",
  AUTH_SECRET: "__AUTH_SECRET_BUILD__"
} as const;

function readAuthEnv(name: keyof typeof buildPlaceholders) {
  const value = process.env[name]?.trim();
  if (value) {
    return value;
  }

  if (isProductionBuild()) {
    return buildPlaceholders[name];
  }

  return requireEnv(name);
}

export function getAdminUsername() {
  return readAuthEnv("ADMIN_USERNAME");
}

export function getAdminPassword() {
  return readAuthEnv("ADMIN_PASSWORD");
}

export function getAuthSecret() {
  return readAuthEnv("AUTH_SECRET");
}

const exampleValues = new Set([
  ...Object.values(buildPlaceholders),
  "build-placeholder", "change-me", "replace-me", "replace-with-long-random-string",
  "replace-this-with-a-long-random-string", "replace-this-for-cron-runner"
]);

function usableKey(value: string) {
  return value.length >= 32 && !exampleValues.has(value);
}

export function validateRuntimeSecrets() {
  if (process.env.NODE_ENV !== "production" || isProductionBuild()) return;
  const password = getAdminPassword();
  const secret = getAuthSecret();
  const runner = process.env.JOB_RUNNER_SECRET?.trim();
  if (password.length < 12 || exampleValues.has(password) || password === getAdminUsername()) {
    throw new Error("Configure an independent ADMIN_PASSWORD of at least 12 characters.");
  }
  if (!usableKey(secret) || secret === password) {
    throw new Error("Configure an independent AUTH_SECRET of at least 32 characters.");
  }
  if (runner && (!usableKey(runner) || runner === secret || runner === password)) {
    throw new Error("Unset JOB_RUNNER_SECRET or configure an independent key of at least 32 characters.");
  }
}

// Rotating either admin credential invalidates sessions issued before the change.
export function sessionKey() {
  return createHmac("sha256", getAuthSecret())
    .update(JSON.stringify(["nav-atlas:admin", getAdminUsername(), getAdminPassword()]))
    .digest("base64url");
}

export function isAuthorizedJob(request: Request) {
  const key = process.env.JOB_RUNNER_SECRET?.trim();
  if (!key || !usableKey(key)) return false;
  const bearer = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  return safeEqualSecret(request.headers.get("x-job-runner-secret")?.trim(), key) || safeEqualSecret(bearer, key);
}

export function safeEqualSecret(candidate: string | null | undefined, expected: string): boolean {
  if (typeof candidate !== "string") {
    return false;
  }

  const candidateDigest = createHash("sha256").update(candidate, "utf8").digest();
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(candidateDigest, expectedDigest);
}
