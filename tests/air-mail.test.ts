import { afterEach, expect, it, vi } from "vitest";
import { drawIndex, markOpened, openedToday, readShelf, resolveMail, shelfKey, toggleSaved } from "@/components/directory/air-mail";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("keeps the first pick stable until local midnight and avoids duplicates in a bag", () => {
  const morning = new Date(2026, 11, 31, 6);
  const evening = new Date(2026, 11, 31, 23, 59);
  const nextDay = new Date(2027, 0, 1, 0, 1);
  const first = drawIndex(11, [], morning, true);
  expect(drawIndex(11, [], evening, true)).toBe(first);
  expect(drawIndex(11, [], nextDay, true)).not.toBe(first);
  const bag = [first];
  for (let i = 1; i < 11; i++) {
    bag.push(drawIndex(11, bag, morning, false));
    bag.sort((a, b) => a - b);
  }
  expect(bag).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

it("still lets a visitor unwrap when the browser blocks storage, without claiming a bookmark was saved", () => {
  const deny = () => { throw new Error("Storage blocked"); };
  vi.stubGlobal("localStorage", { getItem: deny, setItem: deny });
  const date = new Date(2026, 9, 31);
  markOpened(date);
  expect(openedToday(date)).toBe(true);
  expect(openedToday(new Date(2026, 10, 1))).toBe(false);
  expect(toggleSaved("public-id")).toBeNull();
  expect(readShelf()).toEqual([]);
});

it("looks up the current public entry instead of following data from browser storage", async () => {
  const store = new Map([[shelfKey, JSON.stringify([{ href: "https://example.test" }, "abc", "abc"])]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key),
    setItem: (key: string, value: string) => store.set(key, value)
  });
  expect(readShelf()).toEqual(["abc"]);
  expect(toggleSaved("def")).toEqual(["def", "abc"]);
  expect(store.get(shelfKey)).toEqual('["def","abc"]');
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const signal = new AbortController().signal;
  for (const result of [
    [],
    [{ id: "link-other", href: "https://example.test", label: "Unrelated" }],
    [{ id: "link-abc", href: "javascript:void(0)", label: "Unsafe" }],
    [{ id: "link-abc", href: "https://name:secret@example.test/", label: "Private" }]
  ]) {
    fetch.mockResolvedValueOnce(Response.json(result));
    expect(await resolveMail("abc", true, signal)).toBeNull();
  }
  fetch.mockResolvedValueOnce(Response.json([{ id: "link-abc", label: "New name", href: "https://example.test/new" }]));
  expect(await resolveMail("abc", true, signal)).toMatchObject({ title: "New name", host: "example.test" });
});
