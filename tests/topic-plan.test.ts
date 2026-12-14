import { expect, it } from "vitest";
import { parsePlan, topicCandidates, topicPrompt } from "@/lib/topic-plan";
import type { LinkRecord } from "@/lib/types";

it("accepts an empty shortlist but rejects invented or repeated positions and URL output", () => {
  const direction = "核对是否支持导出色值。";
  expect(parsePlan(JSON.stringify({ direction, picks: [] }), 3, false)?.picks).toEqual([]);
  expect(parsePlan("建议：" + JSON.stringify({direction, picks:[2,1]}), 2, false)?.picks).toEqual([2,1]);
  for (const picks of [[0], [2,2], [4], [1,"2"], [1.5]]) {
    expect(parsePlan(JSON.stringify({ direction, picks }), 3, false)).toBeUndefined();
  }
  expect(parsePlan(JSON.stringify({ direction: "试试 https://example.org", picks: [1] }), 2, false)).toBeUndefined();
});

it("prioritizes relevant candidates, excludes failed pages and does not send IDs or URLs", () => {
  const links = Array.from({length:55}, (_,i) => ({
    id: "private-id-" + i, url: "https://site.example/path?q=private", title: "Tool " + i,
    description: i > 52 ? "选择配色" : "其他", status: i === 53 ? "broken" : "healthy", httpStatus: i === 53 ? 410 : 200
  })) as LinkRecord[];
  const candidates = topicCandidates("配色", links);
  expect(candidates).toHaveLength(48);
  expect(candidates[0].title).toBe("Tool 54");
  expect(topicCandidates("为封面选配色", links, true).map(s => s.title)).toEqual(["Tool 54"]);
  expect(topicCandidates("编曲", links, true)).toHaveLength(0);
  const prompt = topicPrompt("配色", candidates);
  expect(prompt).not.toMatch(/private|https|Tool 53/);
});
