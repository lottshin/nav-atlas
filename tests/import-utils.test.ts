import { describe, expect, it } from "vitest";

import { parseBookmarksHtmlText, parseJsonImportText } from "@/lib/import-utils";

describe("import-utils", () => {
  it("parses JSON exports while filtering non-HTTP(S) URLs and unsafe icons", () => {
    const payload = JSON.stringify({
      categories: [{ id: "cat-ai", name: "AI Tools" }],
      links: [
        {
          title: "OpenAI",
          url: "https://openai.com",
          description: "AI research",
          icon: "spark",
          categoryId: "cat-ai",
          sortOrder: 1
        },
        {
          title: "Bad Scheme",
          url: "javascript:alert(1)",
          description: "XSS attempt",
          categoryId: "cat-ai"
        },
        {
          title: "Unsafe Icon",
          url: "https://example.com",
          description: "Valid link with unsafe icon",
          icon: "javascript:alert(1)",
          categoryName: "Design"
        }
      ]
    });

    const items = parseJsonImportText(payload);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      title: "OpenAI",
      url: "https://openai.com",
      icon: "spark",
      sourceCategory: "AI Tools"
    });
    expect(items[1]).toMatchObject({
      title: "Unsafe Icon",
      url: "https://example.com",
      icon: "",
      sourceCategory: "Design"
    });
  });

  it("parses browser bookmarks HTML and skips bookmarklets or internal browser URLs", () => {
    const html = `
      <!DOCTYPE NETSCAPE-Bookmark-file-1>
      <DL><p>
        <DT><H3>Dev &amp; Docs</H3>
        <DL><p>
          <DT><A HREF="https://github.com/org/repo?a=1&amp;b=2" DESCRIPTION="Code &amp; hosting">GitHub</A>
          <DT><A HREF="javascript:void(0)">Bookmarklet</A>
          <DT><A HREF="chrome://settings">Settings</A>
        </DL><p>
      </DL><p>
    `;

    const items = parseBookmarksHtmlText(html);
    expect(items).toHaveLength(1);
    expect(items[0]).toEqual({
      title: "GitHub",
      url: "https://github.com/org/repo?a=1&b=2",
      description: "Code & hosting",
      icon: "",
      sourceCategory: "Dev & Docs",
      sortOrder: 1
    });
  });
});
