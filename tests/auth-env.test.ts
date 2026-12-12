import { describe, expect, it } from "vitest";

import { safeEqualSecret } from "@/lib/auth-env";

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
