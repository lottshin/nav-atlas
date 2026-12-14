import { describe, expect, it } from "vitest";
import { suggestIntake } from "@/lib/intake";
import { parseDescriptionCopy } from "@/lib/description-copy";

const categories = [
  { id: "music", name: "音乐", slug: "music" },
  { id: "tools", name: "实用工具", slug: "日常" }
];
const source = {
  siteName: "Link Inspector", faviconUrl: null, title: "分享链接反查用户主页 | Link Inspector",
  description: "粘贴社交平台和音乐平台的分享链接，反查其中的账号信息，识别追踪标识与隐私泄露风险。免费在线检测。"
};

describe("local suggestions without model copy", () => {
  it("selects the actual utility, not a platform mentioned in a long list", () => {
    const draft = suggestIntake("https://independent.example/", source, categories);
    expect(draft).toMatchObject({ title: source.siteName, categoryId: "tools" });
    expect(draft.description).toMatch(/分享链接.*账号.*追踪/);
    expect(draft.descriptionEn).toMatch(/shared links.*account.*tracking/);
    expect(parseDescriptionCopy(JSON.stringify(draft))).not.toBeNull();
  });

  it("does not claim an account check when only tracking detection is mentioned", () => {
    const draft = suggestIntake("https://independent.example/", {
      ...source, title: "Check shared links for tracking data", description: null
    }, [{ id: "tools", name: "Resources", slug: "utilities" }]);
    expect(draft.categoryId).toBe("tools");
    expect(draft.description).toContain("追踪");
    expect(draft.description).not.toContain("账号");
  });

  it("can extract a full action from a page title or a long description", () => {
    const draft = suggestIntake("https://paper.example/", {
      ...source, title: "Paper | Compare two maps", description: "欢迎访问这家长年收录各地历史资料和手绘图纸的数字档案馆，查看同一城市的历代地图。"
    }, []);
    expect(draft).toMatchObject({ description: "查看同一城市的历代地图。", descriptionEn: "Compare two maps.", categoryId: "" });
  });

  it("does not pretend a domain is an extracted or translated title", () => {
    expect(suggestIntake("https://unknown.example/?q=tracking", null, categories)).toMatchObject({
      title: "", titleEn: "", description: "", descriptionEn: "", categoryId: ""
    });
  });
});
