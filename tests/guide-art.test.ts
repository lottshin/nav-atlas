import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GuidePrintArt } from "@/components/guides/GuidePrintArt";
import { expect, it } from "vitest";
import { covers, guideArt, inks } from "@/lib/guide-art";

it("selects artwork by topic and uses the same edition in both languages", () => {
  const source = { title:"独立游戏封面", titleEn:"Indie game artwork" };
  const auto = guideArt(source);
  expect(auto.cover[0]).toBe("games");
  expect(guideArt({...source, titleEn:"Game art"})).toEqual(auto);
  expect(guideArt({...source,cover:"design",ink:"pine"})).toMatchObject({
    src:"/guide-art/design.svg",color:"#105647"
  });
  expect(guideArt({title:"找几本好书"}).cover[0]).toBe("book");
});

it("ignores unknown keys from old archives", () => {
  const bad = {title:"音乐",cover:"../../escape",ink:"red"} as unknown as Parameters<typeof guideArt>[0];
  expect(guideArt(bad)).toEqual(guideArt({title:"音乐"}));
});

// Update the static SVGs used by both the browser and sharp with npm run art:guides.
it.each(covers)("ships the current pilot drawing for %s", async (cover) => {
  const art = guideArt({title:"test",cover});
  const svg = renderToStaticMarkup(createElement(GuidePrintArt, { cover }));
  await expect(svg).toMatchFileSnapshot("../public" + art.src);
  expect(inks).toContain(art.ink);
});
