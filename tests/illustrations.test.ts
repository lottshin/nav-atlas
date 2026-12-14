import { describe, expect, it } from "vitest";
import { findPrints, prints, relatedPrints, shelves } from "@/components/admin/illustration-catalog";
import { illustrationLabels, isIllustrationId, resolveIllustration } from "@/lib/illustrations";

const sample = { title: "Example", url: "https://www.example.org/", category: "其他" };

describe("editor illustration catalog", () => {
  it("exposes each saved illustration exactly once, with the active print first and three nearby choices", () => {
    expect([...prints].sort()).toEqual(Object.keys(illustrationLabels).sort());
    for (const { ids } of shelves) {
      for (const id of ids) {
        const suggestions = relatedPrints(id);
        expect(suggestions[0]).toBe(id);
        expect(new Set(suggestions).size).toBe(4);
        expect(suggestions.every(item => ids.includes(item))).toBe(true);
      }
    }
    expect(relatedPrints("gamepad")).toEqual(["gamepad", "arcade", "labHandheld", "labCartridge"]);
  });

  it("finds a subject by name, purpose and mixed-language keywords", () => {
    expect(findPrints("播客")).toEqual(["mic"]);
    expect(findPrints(" PODCAST ")).toEqual(findPrints("播客"));
    expect(findPrints("音乐")).toEqual(findPrints("music"));
    expect(findPrints("ＰＰＴ 模板")).toEqual(["slides"]);
    expect(findPrints("vector 曲线")).toEqual(["penTool"]);
    expect(findPrints("bezier")).toEqual(findPrints("Bézier"));
    expect(findPrints("Rain")[0]).toBe("cloud");
    expect(findPrints("lock")[0]).toBe("lock");
    expect(findPrints("   ")).toEqual(prints);
    expect(findPrints("no-such-print")).toEqual([]);
  });
});

describe("poster artwork", () => {
  it("gives a dedicated host precedence over a translated title but ignores unrelated hosting services", () => {
    expect(resolveIllustration({ ...sample, url: "vercel.com", title: "Notion 工具" })).toEqual({ id: "peaks", variant: 0 });
    expect(resolveIllustration({ ...sample, url: "linear.app", title: "项目管理" })).toEqual({ id: "sprint", variant: 0 });
    expect(resolveIllustration({ ...sample, url: "skylab.vercel.app", title: "天文地图" }).id).toBe("telescope");
    expect(resolveIllustration({ ...sample, title: "Linear algebra calculator" }).id).toBe("calculator");
  });

  it("matches new subjects in both languages and restores automatic matching after a manual override", () => {
    for (const [zh, en, expected] of [
      ["播客录音", "Podcast recorder", "mic"],
      ["矢量绘画", "Vector drawing", "penTool"],
      ["气象地图", "Weather map", "cloud"],
      ["浏览器快捷键", "Keyboard shortcuts", "keyboard"],
      ["化学元素周期表", "Periodic table", "flask"]
    ]) {
      const site = { ...sample, description: zh };
      const automatic = resolveIllustration(site);
      expect(automatic.id).toBe(expected);
      expect(resolveIllustration({ ...site, description: en })).toEqual(automatic);
      expect(resolveIllustration({ ...site, illustration: "gamepad" })).toEqual({ id: "gamepad", variant: 0 });
      expect(resolveIllustration({ ...site, illustration: "" })).toEqual(automatic);
    }
  });

  it("retains a dedicated site drawing unless an editor explicitly overrides it", () => {
    const film = { ...sample, url: "https://movie.douban.com/", description: "下载电子书" };
    expect(resolveIllustration(film)).toEqual({ id: "frames", variant: 0 });
    expect(resolveIllustration({ ...film, illustration: "carton" }).id).toBe("carton");
    for (const id of ["", "constructor", "__proto__", "missing"]) {
      expect(isIllustrationId(id)).toBe(false);
      expect(resolveIllustration({ ...film, illustration: id })).toEqual(resolveIllustration(film));
    }
  });

  it("prefers a specific activity to the broader category in both languages", () => {
    const site = { ...sample, category: "素材" };
    const chinese = resolveIllustration({ ...site, description: "免费制作游戏音效" });
    const english = resolveIllustration({ ...site, category: "Assets", title: "Game audio" });
    expect(chinese.id).toBe("synth");
    expect(english).toEqual(chinese);
    expect(resolveIllustration({ ...site, title: "PPT 模板", description: "游戏音效" }).id).toBe("slides");
  });

  it("uses stable domain variants and ignores tracking parameters and translated titles", () => {
    const expected = resolveIllustration({ ...sample, category: "书库" });
    expect(resolveIllustration({
      ...sample, title: "书站", url: "http://EXAMPLE.org/?source=mapgen#openai", category: "Library"
    })).toEqual(expected);
    expect(resolveIllustration({ ...sample, url: "example.org", category: "书库" })).toEqual(expected);
    const unknown = Array.from({ length: 30 }, (_, i) => resolveIllustration({
      ...sample, url: `https://site-${i}.example.org`
    }));
    expect(new Set(unknown.map(x => x.id)).size).toBeGreaterThan(3);
    expect(new Set(unknown.map(x => x.variant)).size).toBe(unknown.length);
    expect(() => resolveIllustration({ ...sample, url: "https://" })).not.toThrow();
  });
});
