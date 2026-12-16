# Nav Atlas · Brand guide

Nav Atlas is a bilingual directory. A folded map marks the site, a cat on a paper plane delivers a surprise, and the color of each poster tells readers where it leads.

## Names and copy

- **Nav Atlas** is the project name and default masthead. Editors can change the masthead and the small header label in Settings.
- **众所周知** (Chinese) and **As we all know** (English) are the homepage titles. Keep the exact casing in [site-brand.ts](lib/site-brand.ts). On other pages, put the topic and page number before the brand.
- The default tagline is **众所周知导航，收藏鲜为人知的好网站。** / **A collection of little-known corners of the web.** The longer Chinese name also appears in the homepage search description and site aliases.
- Describe what someone can do on a site. For a guide, lead with a question or a task and explain why each link helps. Check both languages at phone width.

## Color and type

| Directory surface | Light | Dark |
| --- | --- | --- |
| Background / text | `#F2F3F4` / `#141617` | `#121417` / `#F6F7F4` |
| Active controls and focus | Cobalt `#3559D6` | Lime `#C1FA58` |
| Featured website, dark lettering | Lime `#BBF554` | Lime `#B7E96B` |
| Featured guide, white lettering | [Cobalt, pine, violet or vermilion](lib/guide-art.ts) | Match the chosen cover |

Keep the list quiet: fine rules, bold names, short descriptions. Use Inter with system fallbacks for Chinese, and JetBrains Mono for counters and key labels. Reserve the largest, tightly spaced type for the masthead and poster titles.

## Marks and artwork

The favicon is the pilot on a cobalt tile, with a lime wing and white paws. Keep the inline map in the active control color. Check both the [directory header](components/directory/directory-desk.tsx) and [admin header](components/admin/admin-shell.tsx) when changing its geometry.

Keep the pilot recognizable by its black ear, blue scarf and paws resting on the lime plane. [CatPlane.tsx](components/directory/CatPlane.tsx) adds the holiday accessories and animation hooks. The small plane on the carousel tracks position and direction without a rider.

The header and all 12 guide covers share the face, scarf, paws and paper plane in [Pilot.tsx](components/directory/Pilot.tsx). Change the props and pose in [GuidePrintArt.tsx](components/guides/GuidePrintArt.tsx) to illustrate a topic. After editing either drawing run `npm run art:guides`, review the regenerated SVGs in `public/guide-art` and commit them alongside the source. The directory, Studio and both PNG formats use those same files.

## Publishing assets

| Surface | Files |
| --- | --- |
| Browser and home screen | [SVG](app/icon.svg) · [ICO](public/favicon.ico) · [Apple touch icon](app/apple-icon.png) |
| Installation and metadata | [Manifest](app/manifest.ts) · [Layout](app/layout.tsx) · [Page metadata](lib/site-meta.ts) |
| Social cards | [Open Graph](app/opengraph-image.png) · [X](app/twitter-image.png) |

Both social cards are static **1200 × 630** images. The dark layout pairs the wordmark and lime copy with the pilot. Editing site settings does not regenerate the artwork. When changing the identity, export both cards together and check them at thumbnail size.

See the [interface guide](design-system/MASTER.md) for layout, controls and responsive behavior.
