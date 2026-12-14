import { expect, it } from "vitest";
import { newEntry, planQueue, reviewed, selectable } from "@/components/admin/intake-queue";

it("deduplicates canonical URLs without collapsing different pages, and keeps original line numbers", () => {
  expect(planQueue("Example.org\r\n\nhttps://example.org/\nfile:///etc\nexample.org/a\nexample.org/b")).toEqual({
    urls: ["https://example.org/", "https://example.org/a", "https://example.org/b"], repeats: 1, invalid: [4]
  });
});

const item = newEntry("https://example.org/", "");
const draft = { ...item.draft, title: "Palettes", categoryId: "design", description: "对比配色。", descriptionEn: "Compare palettes." };

it("requires review for missing copy, a partial read or a model error; blocks duplicates", () => {
  expect(reviewed(item, { status: "ready", draft }, "").checked).toBe(true);
  expect(reviewed(item, { status: "ready", draft: { ...draft, descriptionEn: "" } }, "").checked).toBe(false);
  expect(reviewed(item, { status: "partial", draft }, "", "offline").checked).toBe(false);
  expect(reviewed(item, { status: "ready", draft }, "", "model failed").checked).toBe(false);
  expect(selectable(reviewed({ ...item, draft }, { status: "duplicate", title: "Saved" }, ""))).toBe(false);
});

it("respects category context, then manual choices, even an explicitly cleared field on retry", () => {
  const first = reviewed(item, { status: "ready", draft }, "art");
  expect(first.draft.categoryId).toBe("art");
  const changes = { title: "Custom", description: "", categoryId: "tools", illustration: "camera" };
  const second = reviewed({ ...first, changes }, { status: "ready", draft }, "art");
  expect(second.draft).toMatchObject(changes);
  expect(second.checked).toBe(false);
  expect(reviewed({ ...first, selection: false }, { status: "ready", draft }, "").checked).toBe(false);
});
