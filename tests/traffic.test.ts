import { expect, it } from "vitest";
import { aggregate, summarizeTraffic, trafficDay } from "@/lib/traffic";
import { parseTraffic, searchLabel, type TrafficEvent } from "@/lib/traffic-events";

it("normalizes multilingual queries, ignores contact details and never forwards extra fields", () => {
  expect(searchLabel("  ＰＰＴ   模板 ")).toBe("ppt 模板");
  expect(searchLabel("C++")).toBe("c++");
  for (const input of ["me@example.org", "https://example.org/?code=abcd", "sk-sample", "tel 135 1111 2222", "验证码 8032", "a".repeat(60)]) {
    expect(searchLabel(input)).toBe("");
  }
  expect(parseTraffic({ kind: "click", id: "x", source: "anything" })).toBeNull();
  expect(parseTraffic({ kind: "view", url: "secret" })).toEqual({ kind: "view" });
  expect(parseTraffic({ kind: "search", term: "books", empty: "yes", scoped: false })).toBeNull();
});

it("rolls days at midnight UTC+8, keeps filtered misses distinct and ranks by total opens", () => {
  const start = Date.parse("2026-12-14T15:59:59Z");
  const day = trafficDay(start);
  const next = trafficDay(start + 1000);
  expect([day, next]).toEqual(["2026-12-14", "2026-12-15"]);
  const report = summarizeTraffic([
    aggregate(day, [
      { kind: "view" }, { kind: "click", id: "__proto__", source: "guide" },
      { kind: "search", term: "design", empty: true, scoped: true },
      { kind: "search", term: "fonts", empty: true, scoped: false }
    ]),
    aggregate(next, [
      { kind: "click", id: "__proto__", source: "list" },
      { kind: "click", id: "other", source: "list" },
      { kind: "search", term: "design", empty: false, scoped: false }
    ])
  ]);
  expect(report.totals).toEqual({ views: 1, clicks: 3, searches: 3, empty: 2 });
  expect(report.popular[0]).toEqual({ id: "__proto__", count: 2 });
  expect(report.origins[0]).toEqual({ source: "list", count: 2 });
  expect(report.searches[0]).toEqual({ term: "design", total: 2, empty: 0, scopedEmpty: 1 });
  expect(report.gaps[0].term).toBe("fonts");
});

it("caps the daily word list while preserving counts for established terms", () => {
  const events: TrafficEvent[] = Array.from({ length: 1100 }, (_, i) => ({
    kind: "search", term: "word " + i, empty: false, scoped: false
  }));
  const result = aggregate("2026-12-14", [...events, events[0]]);
  expect(result.searches).toBe(1101);
  expect(Object.keys(result.terms)).toHaveLength(1000);
  expect(summarizeTraffic([result]).searches[0].total).toBe(2);
});
