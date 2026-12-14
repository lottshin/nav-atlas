import { describe, expect, it } from "vitest";
import { parseSiteFile, planImport } from "@/components/admin/import-preview";

describe("import preview", () => {
  it.each(["links.htm", "BOOKMARKS.HTML"])("accepts browser bookmark extension %s", filename => {
    const file = parseSiteFile(filename, '<H3> Work </H3><A HREF="https://docs.example.com"> Docs </A>');
    expect(file).toMatchObject({ sourceType: "bookmarks-html", items: [{ sourceCategory: "Work", title: "Docs" }] });
  });

  it("counts duplicates in the directory and across preview pages in the same order as import", () => {
    const links = Array.from({ length: 11 }, (_, index) => ({
      url: "https://site.example/" + index, title: "A site", category: "Articles"
    }));
    links.push({ url: "https://SITE.example:443/1", title: "Repeat", category: "Other" });
    const { items } = parseSiteFile("sites.json", JSON.stringify({ links }));
    const plan = planImport([{ url: "https://site.example/0" }], items);
    expect(plan.duplicateCount).toBe(2);
    expect(plan.rows.filter(row => row.duplicate).map(row => row.item.title)).toEqual(["A site", "Repeat"]);
    expect(Array.from(plan.counts)).toEqual([["Articles", 11], ["Other", 1]]);
  });
});
