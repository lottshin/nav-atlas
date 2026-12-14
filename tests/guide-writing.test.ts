import { beforeEach, describe, expect, it, vi } from "vitest";
import { suggestGuide } from "@/app/admin/(panel)/guides/actions";
import { parseDescriptionCopy } from "@/lib/description-copy";
import { saveDescriptionModel } from "@/lib/description-model";
import { applyWords, guideSource, guideWords, validGuideRequest, type GuideSource } from "@/lib/guide-copy";
import { parseGuideWords } from "@/lib/guide-writing";

// Exercise the real action, provider loader and generator together. No disk,
// repository, DNS or HTTP requests, even if the developer has a configured model.
const mock = vi.hoisted(() => ({
  auth: vi.fn(), sites: vi.fn(), read: vi.fn(), complete: vi.fn(), save: vi.fn()
}));
vi.mock("@/auth", () => ({ auth: mock.auth }));
vi.mock("@/lib/repository", () => ({ getLinkRecords: mock.sites }));
vi.mock("@/lib/guides", () => ({ saveGuide: mock.save }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-env", () => ({ getAuthSecret: () => "guide-test-secret" }));
vi.mock("node:fs/promises", () => ({ readFile: mock.read }));
vi.mock("@/lib/atomic-fs", () => ({
  writeFileAtomic: async (_file: string, data: Buffer) => { mock.read.mockResolvedValue(data); }
}));
vi.mock("@/lib/ssrf-guard", () => ({ assertSafeModelUrl: vi.fn() }));
vi.mock("@/lib/model-transport", () => ({ requestCompletion: mock.complete }));

const provider = { apiKey: "guide-test-key", baseUrl: "https://model.example/v1", model: "sample" };
const sites = [
  { id: "id-export", title: "导出工具", url: "https://private.example/export", description: "", descriptionEn: "Export a PDF" },
  { id: "id-skip", title: "未选择的网站", url: "https://private.example/other", description: "" },
  { id: "id-edit", title: "排版", url: "https://private.example/edit", description: "<b>调整</b> 字号 https://hidden.example/" }
];
function draft(): GuideSource {
  return {
    title: "印刷手册", titleEn: "", intro: "", introEn: "",
    items: [
      { linkId: "id-edit", reason: "先检查排版", reasonEn: "" },
      { linkId: "id-export", reason: "", reasonEn: "Export the layout" }
    ]
  };
}
const reply = (content: unknown) => ({ ok: true, text: JSON.stringify(content) });

describe("guide suggestions", () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    mock.auth.mockResolvedValue({ user: {} });
    mock.sites.mockResolvedValue(sites);
    expect((await saveDescriptionModel(provider)).ok).toBe(true);
  });

  it("rejects signed-out callers before reading site data or the model configuration", async () => {
    mock.auth.mockResolvedValue(null);
    expect(await suggestGuide(draft(), ["intro"])).toEqual({ ok: false, reason: "disabled" });
    expect(mock.sites).not.toHaveBeenCalled();
    expect(mock.read).not.toHaveBeenCalled();
    expect(mock.complete).not.toHaveBeenCalled();
  });

  it("rejects blank briefs, missing or duplicated sites and targets outside the editable rows", async () => {
    const input = draft();
    expect(await suggestGuide({ ...input, title: "<b> </b> private.example/file?q=test", items: [] }, ["title"])).toEqual({ ok: false, reason: "insufficient" });
    expect(await suggestGuide({ ...input, title: " ", items: [] }, ["title"])).toEqual({ ok: false, reason: "insufficient" });
    for (const targets of [[], ["slug"], ["published"], ["__proto__"], ["reason0"], ["reasonEn3"], ["intro", "intro"]]) {
      expect(await suggestGuide(input, targets)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(await suggestGuide({ ...input, items: [input.items[0], input.items[0]] }, ["reason1"]))
      .toEqual({ ok: false, reason: "invalid" });
    mock.sites.mockResolvedValueOnce(sites.slice(1));
    expect(await suggestGuide(input, ["reason2"])).toEqual({ ok: false, reason: "invalid" });
    expect(mock.complete).not.toHaveBeenCalled();
  });

  it("limits a batch to eight fields even when more valid rows exist", () => {
    const input = draft();
    input.items.push({ linkId: "third", reason: "", reasonEn: "" });
    const keys = Object.keys(guideWords(input));
    expect(validGuideRequest(input, keys.slice(0, 8))).toBe(true);
    expect(validGuideRequest(input, keys.slice(0, 9))).toBe(false);
  });

  it("passes only ordered facts to the model and only requested text back to the editor", async () => {
    const input = { ...draft(), slug: "private-slug", published: false, intro: "检查印刷 www.hidden.example" };
    const snapshot = structuredClone(input);
    const words = { reasonEn1: "Check the type size before export.", reason2: "导出排好版的文件。" };
    mock.complete.mockResolvedValueOnce(reply({
      ...words, slug: "replacement", published: true, items: [], title: "不应替换", reason3: "多余的推荐"
    }));
    const result = await suggestGuide(guideSource(input), ["reasonEn1", "reason2"]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.words).toEqual(words);
    const prompt = mock.complete.mock.calls[0][2];
    expect(JSON.parse(prompt)).toEqual({
      title: "印刷手册", intro: "检查印刷",
      sites: [
        { position: 1, name: "排版", description: "调整 字号", reason: "先检查排版" },
        { position: 2, name: "导出工具", description: "Export a PDF", reasonEn: "Export the layout" }
      ]
    });
    expect(applyWords(input, result.words)).toEqual({
      ...guideSource(input),
      items: [{ ...input.items[0], reasonEn: words.reasonEn1 }, { ...input.items[1], reason: words.reason2 }]
    });
    expect(input).toEqual(snapshot);
    expect(mock.save).not.toHaveBeenCalled();
  });

  it("retries just malformed fields once, without echoing output or overwriting accepted suggestions", async () => {
    const title = "怎样排版印刷手册？";
    const intro = "先把手册排好版，再导出文件。";
    mock.complete.mockResolvedValueOnce(reply({ title, intro: "<b>错误格式</b>", reason2: null }))
      .mockResolvedValueOnce(reply({ intro, title: "不应采纳", reason2: "不应出现" }));
    expect(await suggestGuide(draft(), ["title", "intro", "reason2"]))
      .toEqual({ ok: true, words: { title, intro }, issue: "insufficient" });
    expect(mock.complete).toHaveBeenCalledTimes(2);
    const [[, , facts], [, retry, retryFacts]] = mock.complete.mock.calls;
    expect(retryFacts).toBe(facts);
    expect(retry).toContain('["intro"]');
    expect(retry).not.toMatch(/错误格式|怎样排版印刷手册/);
  });

  it("keeps the first reason if the retry duplicates it, and stops after two attempts", async () => {
    const reason1 = "放大检查标题和正文的字号。";
    mock.complete.mockResolvedValue(reply({ reason1, reason2: reason1 }));
    expect(await suggestGuide(draft(), ["reason1", "reason2"]))
      .toEqual({ ok: true, words: { reason1 }, issue: "format" });
    expect(mock.complete).toHaveBeenCalledTimes(2);
  });

  it("does not retry a transport failure, missing facts or a leaked credential, or change the draft", async () => {
    const input = draft();
    for (const [response, reason] of [
      [{ ok: false, reason: "network" }, "network"],
      [reply({}), "insufficient"],
      [reply({ titleEn: provider.apiKey }), "invalid-response"]
    ] as const) {
      mock.complete.mockClear().mockResolvedValueOnce(response);
      expect(await suggestGuide(input, ["titleEn"])).toEqual({ ok: false, reason });
      expect(mock.complete).toHaveBeenCalledTimes(1);
      expect(input).toEqual(draft());
      expect(mock.save).not.toHaveBeenCalled();
    }
  });
});

describe("guide copy validation", () => {
  it("accepts one wrapped object without accepting prose, extra keys or multiple competing objects", () => {
    const words = { title: "为游戏封面选配色" };
    const json = JSON.stringify({ ...words, published: true });
    expect(parseGuideWords("结果如下：\n" + json + "\n结束", ["title"]).accepted).toEqual(words);
    expect(parseGuideWords(json + json, ["title"]).accepted).toEqual({});
    expect(parseGuideWords("[" + json + "]", ["title"]).accepted).toEqual({});
  });
  it("accepts a three-sentence introduction and a two-step reason that would not fit a site card", () => {
    const words = {
      title: "怎样排版印刷手册？",
      intro: "准备打印手册时，先看标题和正文能否区分。调整字号和行距。最后导出一份文件供校对。",
      reason1: "先对照标题和正文，调整字号和行距。再检查换行是否拆开了关键字。",
      reasonEn1: "Compare the heading with the body text and adjust their sizes. Check where each line breaks before exporting."
    };
    expect(parseGuideWords(JSON.stringify(words), Object.keys(words))).toEqual({ accepted: words, retry: [] });
    expect(parseDescriptionCopy(JSON.stringify({ description: words.reason1, descriptionEn: words.reasonEn1 }))).toBeNull();
  });

  it.each([
    ["title", "印".repeat(27)], ["intro", "字".repeat(101)], ["reason2", "字".repeat(69)],
    ["titleEn", "in ".repeat(13)], ["introEn", "in ".repeat(53)], ["reasonEn1", "in ".repeat(35)],
    ["title", "《如何排版》"], ["title", "检查排版。"], ["intro", "排版。检查。导出。打印。"], ["reason1", "排版。检查。导出。"],
    ["titleEn", "Check 字号"], ["intro", "Check the layout."], ["reasonEn2", "检查字号。"],
    ["reason2", "使用无版权照片。"], ["reasonEn1", "Get royalty-free images."], ["reason2", "参考 https://example.org/"], ["reason1", "**检查字号**"]
  ])("returns invalid %s for revision, without truncating it", (key, value) => {
    expect(parseGuideWords(JSON.stringify({ [key]: value }), [key])).toEqual({ accepted: {}, retry: [key] });
  });
});
