import { expect, it } from "vitest";
import { aggregate, summarizeTraffic, trafficDay } from "@/lib/traffic";
import { entryChannel, parseTraffic, searchLabel, startVisit, type TrafficEvent } from "@/lib/traffic-events";
import { clientFamily } from "@/lib/traffic-profile";
import { lookupRegion, regionCodes } from "@/lib/traffic-geo";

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
  expect(report.totals).toEqual({ views: 1, visits: 0, visitors: 0, clicks: 3, searches: 3, empty: 2 });
  expect(report.popular[0]).toEqual({ id: "__proto__", count: 2 });
  expect(report.origins[0]).toEqual({ source: "list", count: 2 });
  expect(report.searches[0]).toEqual({ term: "design", total: 2, empty: 0, scopedEmpty: 1 });
  expect(report.gaps[0].term).toBe("fonts");
});

it("counts every refresh, new visits after inactivity, and one browser across days", () => {
  const browser = "ab".repeat(16);
  const view = { kind: "view", browser } as const;
  expect(startVisit(1000, 1000 + 1799999)).toBe(false);
  expect(startVisit(1000, 1000 + 1800000)).toBe(true);
  const monday = aggregate("2026-12-14", [{ ...view, channel: "portfolio" }, view, view]);
  const tuesday = aggregate("2026-12-15", [{ ...view, channel: "direct" }, view]);
  const report = summarizeTraffic([monday, tuesday]);
  expect(report.totals).toMatchObject({ views: 5, visits: 2, visitors: 1 });
  expect(report.trend.map(row => row.visitors)).toEqual([1,1]);
  expect(report.arrivals.map(row => row.count)).toEqual([1,1]);
  expect(JSON.stringify(tuesday)).not.toContain(browser);
  expect(JSON.stringify(report)).not.toContain("sketch");
  aggregate(tuesday.date, [{ ...view, browser: "12".repeat(16), channel: "github" }], tuesday);
  expect(summarizeTraffic([monday,tuesday]).totals).toMatchObject({ views: 6, visits: 3, visitors: 2 });
});

it("does not turn unmeasured or historical page views into direct visits", () => {
  const old = aggregate("2026-12-15", [{ kind: "view" }]);
  old.views = 121;
  const updated = aggregate(old.date, [{kind: "view", browser: "a".repeat(32), channel: "google"}], old);
  expect(summarizeTraffic([updated])).toMatchObject({
    measured: 1, totals: { views: 122, visits: 1, visitors: 1 }, arrivals: [{channel:"google", count:1}]
  });
});

it("retains allowlisted channel names only, with exact domain boundaries", () => {
  const origin = "https://example.org";
  expect(entryChannel("", origin, "shinve")).toBe("portfolio");
  expect(entryChannel("", origin, null)).toBe("direct");
  expect(entryChannel(origin + "/guide", origin, null)).toBeUndefined();
  expect(entryChannel("https://www.google.co.uk/search?q=something", origin, null)).toBe("google");
  expect(entryChannel("https://notgithub.com/", origin, null)).toBe("other");
  expect(parseTraffic({ kind: "view", browser: "someone@example.org", channel: "private/path" })).toEqual({kind:"view"});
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

it("keeps the new and returning UV groups exclusive and only includes measured views", () => {
  const monday = "2026-12-14", tuesday = "2026-12-15";
  const profile = { ...clientFamily("Android Mobile Chrome/130"), country:"CN", province:"GD", hour:23 };
  const a = { kind:"view", browser:"1".repeat(32), fresh:true, profile } as const;
  const b = { ...a, browser:"2".repeat(32), fresh:false, profile:{...profile,hour:0} };
  const first = aggregate(monday,[{ kind:"view" }, a, { ...a, fresh:false }]);
  const second = aggregate(tuesday,[b, {...b, browser:a.browser}, {kind:"view", profile:b.profile}]);
  const report = summarizeTraffic([first, second]);
  expect(report.totals.views).toBe(6);
  expect(report.profile).toMatchObject({views:5,visitors:2,newcomers:1,returning:1,province:{GD:5},device:{phone:5}});
  expect(report.profile.heat[0][23]).toBe(2);
  expect(report.profile.heat[1][0]).toBe(3);
  expect(summarizeTraffic([second]).profile).toMatchObject({newcomers:0,returning:2});
  expect(JSON.stringify(report).length).toBeLessThan(4000);
});

it("groups mobile browsers ahead of their compatibility tokens", () => {
  expect(clientFamily("iPhone Mobile CriOS/130 Safari/604")).toMatchObject({device:"phone",browser:"Chrome"});
  expect(clientFamily("Macintosh Mac OS X Safari/604",true)).toMatchObject({device:"tablet",os:"iOS / iPadOS"});
  expect(clientFamily("Windows Chrome/120 Edg/120")).toMatchObject({os:"Windows",browser:"Edge"});
  expect(clientFamily("Android Mobile Chrome/124 MicroMessenger/8")).toMatchObject({device:"phone",browser:"wechat"});
});

it("never accepts location or time from the browser and ignores private addresses",async () => {
  expect(parseTraffic({kind:"view",fresh:true,profile:{country:"CN",hour:1},ip:"127.0.0.1"})).toEqual({kind:"view"});
  expect(await lookupRegion(new Headers({"x-real-ip":"127.0.0.1"}))).toEqual({});
  expect(regionCodes("CN","22")).toEqual({country:"CN",province:"JL"});
  expect(regionCodes("CN","CN-GD")).toEqual({country:"CN",province:"GD"});
  expect(regionCodes("CN","invalid")).toEqual({country:"CN"});
  expect(regionCodes("US","CA")).toEqual({country:"US"});
});
