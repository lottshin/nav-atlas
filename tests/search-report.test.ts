import { expect, it } from "vitest";
import { readSearchReport } from "@/lib/search-report";

it("reads quoted queries and localized Search Console columns without losing zeros", () => {
  const en = readSearchReport('\uFEFFTop queries,Clicks,Impressions,CTR,Position\r\n"art, ""games""",12,"1,200",1%,4.7\r\n');
  expect(en.rows[0]).toEqual({ name: 'art, "games"', impressions:1200, clicks:12, ctr:0.01, position:4.7 });
  const zh = readSearchReport("日期,点击次数,展示次数,点击率,平均排名\n2026-12-13,0,0,0%,");
  expect(zh.rows[0]).toMatchObject({ impressions:0, clicks:0, ctr:0 });
  expect(zh.rows[0].position).toBeUndefined();
});

it("rejects a different export or a malformed number instead of fabricating metrics", () => {
  expect(() => readSearchReport("URL,Status\nexample.com,200")).toThrow();
  expect(() => readSearchReport("Pages,Impressions,Clicks\nexample.com,54,unknown")).toThrow();
});
