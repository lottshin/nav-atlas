import { expect, it } from "vitest";
import { indexingAdvice, matchPath, readIndexExamples, readSearchReport, summarizePerformance } from "@/lib/search-report";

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

it("weights CTR by impressions and does not treat a tiny sample as a priority", () => {
  const report = readSearchReport("Top pages,Clicks,Impressions\n/a,3,30\n/b,0,60\n/c,0,10");
  expect(report.dimension).toBe("page");
  const stats = summarizePerformance(report.rows);
  expect(stats.ctr).toBe(.03);
  expect(stats.opportunities.map(r=>r.name)).toEqual(["/b"]);
});

it("only matches sitemap URLs from the configured origin and distinguishes reported causes", () => {
  const origin = "https://nav.example";
  const paths = new Set(["/", "/category/art?page=2"]);
  const examples = readIndexExamples("URL,Last crawled\nhttps://nav.example/category/art/?page=2&utm_source=x,2026-12-14");
  expect(matchPath(examples[0].url,origin,paths)).toBe("/category/art?page=2");
  for (const url of ["https://elsewhere.example/","javascript:alert(1)","https://nav.example/admin","https://me@nav.example/"]) {
    expect(matchPath(url,origin,paths)).toBeUndefined();
  }
  expect(indexingAdvice(examples[0].reason)).toBe("inspect");
  expect(indexingAdvice("已抓取 - 尚未编入索引")).toBe("content");
  expect(indexingAdvice("Blocked by robots.txt")).toBe("blocked");
  expect(()=>readIndexExamples("日期,未编入索引\n2026-11-20,3")).toThrow();
});
