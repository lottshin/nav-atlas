import { expect, it } from "vitest";
import { iconGroups, recommendIcon, searchIcons } from "@/components/admin/category-icon-catalog";
import { CATEGORY_ICON_OPTIONS, resolveCategoryIcon } from "@/lib/category-icons";

it("keeps each selectable icon available exactly once and preserves saved IDs", () => {
  const ids = iconGroups.flatMap(group => group.ids);
  expect(ids.sort()).toEqual([...CATEGORY_ICON_OPTIONS].sort());
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(resolveCategoryIcon(id, "ai-tools")).toBe(id);
  expect(resolveCategoryIcon("unknown", "developer-tools")).toBe("terminal");
  expect(resolveCategoryIcon(undefined, "constructor")).toBe("grid");
});

it("finds icons by purpose and distinguishes whole words from incidental English matches", () => {
  expect(searchIcons("ＰＰＴ")).toContain("template");
  expect(searchIcons("论文")).toContain("microscope");
  expect(searchIcons("游戏")).toEqual(expect.arrayContaining(["gamepad", "dice", "puzzle"]));
  expect(recommendIcon("独立游戏")).toBe("gamepad");
  expect(recommendIcon("AI tools")).toBe("bot");
  expect(recommendIcon("开发工具")).toBe("code");
  expect(recommendIcon("Daily")).toBe("grid");
});
