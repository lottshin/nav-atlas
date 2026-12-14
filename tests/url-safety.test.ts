import { describe, expect, it } from "vitest";

import { isHttpUrl, isSafeIconInput, toSafeHref, toSafeHttpUrl } from "@/lib/url-safety";

describe("url-safety", () => {
  it("allows only http and https URLs", () => {
    expect(isHttpUrl("https://example.com/path?a=1")).toBe(true);
    expect(isHttpUrl("http://example.com")).toBe(true);
    expect(isHttpUrl("  https://example.com  ")).toBe(true);

    expect(isHttpUrl("")).toBe(false);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("JAVASCRIPT:alert(1)")).toBe(false);
    expect(isHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isHttpUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isHttpUrl("file:///etc/passwd")).toBe(false);
    expect(isHttpUrl("not a url")).toBe(false);
    expect(isHttpUrl("https://user:pass@example.test/")).toBe(false);
  });

  it("normalizes safe URLs and falls back to # for unsafe hrefs", () => {
    expect(toSafeHttpUrl("  https://nav.example.com  ")).toBe("https://nav.example.com");
    expect(toSafeHttpUrl("javascript:void(0)")).toBeNull();
    expect(toSafeHref("https://nav.example.com")).toBe("https://nav.example.com");
    expect(toSafeHref("javascript:alert(1)")).toBe("#");
  });

  it("validates icon inputs safely", () => {
    expect(isSafeIconInput("")).toBe(true);
    expect(isSafeIconInput("spark")).toBe(true);
    expect(isSafeIconInput("/icons/custom.png")).toBe(true);
    expect(isSafeIconInput("https://cdn.example.com/icon.png")).toBe(true);
    expect(isSafeIconInput("data:image/png;base64,iVBORw0KGgo=")).toBe(true);

    expect(isSafeIconInput("//evil.example.com/icon.png")).toBe(false);
    expect(isSafeIconInput("javascript:alert(1)")).toBe(false);
    expect(isSafeIconInput("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false);
    expect(isSafeIconInput("data:text/html;base64,PHNjcmlwdD4=")).toBe(false);
  });
});
