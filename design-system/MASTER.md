# Nav Atlas · Interface guide

See the [brand guide](../BRAND_GUIDE.md) for names, color roles and artwork. Use the CSS variables scoped to each surface: `--atlas-*` in the [directory](../components/directory/desk.module.css) and `--studio-*` in the [admin](../components/admin/studio.module.css).

## Public directory

- **Header:** put the map and brand on the left. Show Guides beside them only when a public guide has visible sites. Keep the right side for language and theme. The admin is reached directly at `/admin`.
- **Home:** pair the masthead and pilot with search, then show the category strip, featured carousel and paginated list. At phone width, search moves below the masthead. Let long category strips scroll horizontally.
- **Featured carousel:** show featured guides before featured websites. Keep the label, title and controls clear of the illustration. [FeaturedBanner](../components/directory/featured-banner.tsx) supports arrows, swipes and buttons. Check direction changes and wrapping in both directions.
- **Category and search:** selection updates the adjacent poster. At 760 px and below, show the artwork in the selected row instead. [AtlasArt](../components/directory/AtlasArt.tsx) provides SVG artwork when a custom cover is absent or fails to load.

[DirectoryDesk](../components/directory/directory-desk.tsx) sets the initial page sizes. Preserve the size of linked category pages so direct links keep their place.

| Viewport | Home | Category | Search |
| --- | ---: | ---: | ---: |
| Up to 760 px | 6 | 6 | 6 |
| 761–1040 px | 6 | 7 | 6 |
| 1041 px and up | 9 | 7 | 6 |

## Editing

Keep the URL field and primary action easy to find. Show the essentials first, with optional translations, cover and advanced fields nearby. Reuse the public artwork in previews. A draft must remain distinguishable from the published version.

The [admin shell](../components/admin/admin-shell.tsx) uses a sticky toolbar, a sidebar and a menu drawer at 900 px and below. Keep utility actions under More tools. Admin theme and language preferences are independent of the directory.

## Interaction checks

- Press `/` to focus search, `Ctrl/Cmd + K` to toggle the command palette and `Esc` to dismiss it. Test arrow navigation across a page boundary. Preserve visible focus, the skip link and localized labels for icon buttons.
- Activate [PaperPilot](../components/directory/PaperPilot.tsx), open the parcel and dismiss the [delivery dialog](../components/directory/Delivery.tsx) by keyboard. With reduced motion enabled, the gift still needs to open without waiting for a flight animation.
- Check both themes and languages on desktop and phone. Include long titles, an empty category, no search results, a failed image and a single featured item.
