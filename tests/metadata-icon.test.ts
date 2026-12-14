import { expect, it, vi } from "vitest";
import { previewWebsiteMetadata, refreshLinkMetadata } from "@/lib/metadata";
import { upsertLocalLinkMetadataRecord } from "@/lib/repository";
import { fetchSafeRemote } from "@/lib/ssrf-guard";

vi.mock("@/lib/env", () => ({ getStorageMode: () => "file" }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/repository", () => ({
  getLinkRecords: async () => [{ id: "site", url: "https://example.test/", faviconUrl: null }],
  upsertLocalLinkMetadataRecord: vi.fn()
}));
vi.mock("@/lib/ssrf-guard", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/ssrf-guard")>(),
  fetchSafeRemote: vi.fn()
}));

function page(html: string) {
  vi.mocked(fetchSafeRemote).mockResolvedValueOnce({
    finalUrl: "https://example.test/en/",
    response: new Response(html)
  });
}

it.each(["apple-touch-icon", "apple-touch-icon-precomposed"])("discovers a relative %s after a redirect", async rel => {
  page(`<link href="touch.png?size=180&amp;v=1" rel="${rel}">`);
  const preview = await previewWebsiteMetadata("https://example.test/");
  expect(preview.faviconUrl).toBe("https://example.test/en/touch.png?size=180&v=1");
});

it("prefers a regular icon over a larger touch image and ignores pinned-tab masks", async () => {
  page(`<link rel="apple-touch-icon" href="large.png" type="image/png" sizes="512x512">
        <link rel="icon mask-icon" href="mask.svg" type="image/svg+xml">
        <link rel="Shortcut Icon" href="//assets.test/icon.ico">`);
  const preview = await previewWebsiteMetadata("https://example.test/");
  expect(preview.faviconUrl).toBe("https://assets.test/icon.ico");
});

it("skips malformed or unsafe candidates before selecting and saving a public icon", async () => {
  page(`<link rel="icon" href="data:image/png,ignored">
        <link rel="icon" href="https://user:pass@example.test/secret">
        <link rel="icon" href="http://127.0.0.1/favicon.ico">
        <link rel="icon" href="https://[invalid">
        <link rel="icon" href="https://service.internal/icon">
        <link rel="apple-touch-icon" href="/touch.png">`);
  const result = await refreshLinkMetadata("site");
  expect(result.faviconUrl).toBe("https://example.test/touch.png");
  expect(upsertLocalLinkMetadataRecord).toHaveBeenCalledWith(result, "https://example.test/", result.faviconUrl);
});

it("does not suggest an icon when only masks or non-HTTP addresses are provided", async () => {
  page('<link rel="mask-icon" href="mask.svg"><link rel="icon" href="file:///icon.png">');
  expect((await previewWebsiteMetadata("https://example.test/")).faviconUrl).toBeNull();
});
