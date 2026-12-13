[Project home](../README.md) · **English** / [简体中文](studio.md) · [Deployment](../DEPLOY.en.md)

# Nav Atlas editor’s guide

Open `/admin` and sign in with the `ADMIN_USERNAME` and `ADMIN_PASSWORD` set at deployment. A new directory starts empty. Create a category before adding your first site, or start with **More tools → Import** if you have browser bookmarks.

## Add your first site

1. On **Overview**, select **Create your first category**. Enter a name and save. Nav Atlas can generate the category address.
2. Return to **Overview**, paste a URL and choose **Add site**. A bare domain gets HTTPS automatically. Adding a site from **Categories** preselects that category.
3. Select **Autofill** and review the name, category and description. Only the URL and category are required. If you leave the name blank, the domain becomes the name.
4. Turn on **Feature on home** to include the site in the homepage carousel. Check both languages in **Live preview**, then select **Create link**. The site is public as soon as you save.

**Autofill** checks for duplicates before requesting the public page without its query string or fragment. It looks for a title, description and same-origin icon, and suggests a category. It fills blank fields only. Use **Undo autofill** to revert its suggestions, or type the details yourself if the page cannot be read.

| To change | Where to look |
| --- | --- |
| English name and description | Open **English copy**. Suggestions come from the page, existing translations or keywords, without a translation service. The public site uses your English copy first, then built-in translations, then the original text. |
| Cover | In **Cover image**, enter an existing HTTPS image URL or a local static path such as `/covers/example.webp`. This field does not upload files. A missing or unreadable image falls back to automatic artwork. |
| Display order | **More settings → Order** puts lower numbers first. You can also change the icon, poster label and list label here. |

**Overview** previews the first four featured items, including guides. Open **Featured** for all featured sites. Manage featured guides separately in **Guides**.

### Organize sites and categories

**Sites** shows 25 filtered results per page. Bulk actions affect **only the selected rows on the current page**. Move all sites out of a category before deleting it. Keep the existing address when renaming a category so old links still work.

The public directory usually shows nine entries on the desktop homepage, seven on category pages and six on phones. File storage reuses a snapshot until the file changes. Saved changes appear on the next read. The server searches both languages, use cases and tags. Measure response times with your own catalog as it grows.

## Publish a guide

A guide answers a question using sites already in the directory. For example, a guide to designing a first game cover might start with a visual reference library, then explain how to use a layout tool.

1. Go to **Guides → New guide**. Enter a title and introduction. Under **Options: English copy and address**, add English text and an optional address. Leave the address blank to generate one.
2. Use **Add from sites** to choose 1–60 sites. Fill in **Why this site?** for each one. Use the arrows to set the reading order. The first site supplies the cover illustration.
3. Select **Preview** to check the article or **Preview banner** to see the homepage treatment in either language. Neither action publishes anything.
4. Turn on **Feature on homepage** if you want a banner, then select **Publish**. Use **View live** to open `/guides/<slug>`.

| Action | What visitors see |
| --- | --- |
| Save draft | A new guide stays private. If a guide is already public, readers still see its last published version. |
| Publish / Publish edits | The guide appears at `/guides`. Featured guides appear in blue banners, most recently published first, before the green site banners. |
| Turn off **Feature on homepage** and publish edits | The banner disappears. The guide remains available in the list and at its original URL. |
| Unpublish | The public version disappears and the draft remains. Unpublish before changing a published guide’s address. |

Guides reference sites by ID. Changes to a site carry through to its guides. Deleted sites disappear from those guides, and a guide with no remaining sites is hidden. The public **Guides** link appears beside the brand as long as at least one guide is available.

## Branding, sharing and search

Use **Settings** to change the Chinese and English brand text, headline, featured label, site name, description, footer quote and dashboard name. **First visit theme** applies until the visitor chooses a theme.

**The public browser tab always reads “众所周知” in Chinese and “As we all know” in English.** Changing the homepage headline does not change the tab title. Social previews can include the specific page name. The search preview is illustrative. The share images are `app/opengraph-image.png` and `app/twitter-image.png`.

### Review what search engines can discover

1. Set the public origin, for example `NAV_PUBLIC_URL=https://nav.example.com`. The fallback is `NEXTAUTH_URL`. Both should use your public HTTP(S) origin in production. Keep local previews on a loopback address and never submit that address to search engines.
2. Open **SEO & traffic → Content review**. Look for empty categories and missing or duplicate descriptions. Use **View XML** to check `/sitemap.xml`, then inspect `/robots.txt` and the share image before submitting your production sitemap.
3. The sitemap includes the homepage, nonempty categories and their pages, public guides and the guide list, tags in use, and published collections and saved views with results. It excludes external destinations, drafts, admin routes, APIs and internal search results.

The full catalog lives behind sign-in at **More tools → Site index** (`/admin/directory`). The old `/directory` route permanently redirects to the homepage. Admin pages, APIs and internal search results are marked noindex. The admin area also requires authentication and permission checks.

### Read actual search performance

Sitemap counts do not tell you how many pages search engines have indexed. To see impressions, clicks, click-through rates and average positions, export a Performance report from Google Search Console and unzip it. In **SEO & traffic → Search performance**, choose a queries, pages or dates CSV in English or Chinese, up to 5 MB. The report stays in the current tab. It is never uploaded or saved, and refreshing clears it.

## Check a site that won’t load

**Link checks** reports what the server can reach from its own network. Select **Check this group** for a batch or **Recheck** for one site. Checks never remove a site automatically.

| Result | What to do |
| --- | --- |
| HTTP 404 / 410 | Verify the URL and check whether the page has moved or been removed. |
| Timeout, DNS, TLS, connection reset, too many redirects, restricted access or rate limiting | Try a different network. These results alone do not establish that a site is offline. |
| Private or reserved address | A local safety check stopped the request. The destination did not return an HTTP status for this check. |
| Details | The page responded. Review the missing title or icon. |

Open **Compare networks** and visit the same URL using **Mainland direct** and **Other network**. Record the results **manually**. Choose **Works** only after seeing the expected content, and **Not found** only after confirming the page is missing. Comparisons use observations for the same URL within the past 24 hours. Older records are for reference and can be cleared individually. Different results do not identify the cause, and two failed attempts still do not prove an outage.

**Automatic checks** are off by default. When enabled, one persistent Node process checks up to eight due sites every five minutes, four at a time. Unchecked sites come first, followed by the oldest checks. Reachable sites, including those missing only page details, are due after seven days. Failed requests are due after 24 hours. **Pause** leaves the current batch running. Use only one scheduler per data store.

## Import, back up and upgrade

**More tools** also includes **Page details**. Database mode adds **Tags**, **Collections**, **Saved views** and **Jobs**.

- **Import** accepts browser bookmark HTML and older JSON exports. Bookmarks supply only the information in the file. JSON can also include `titleEn`, `descriptionEn` and `coverUrl`.
- **Export data** includes drafts and published snapshots under `guides` in the JSON. Import brings in sites only; it cannot restore the complete installation.
- **Before upgrading**, back up and persist the entire `data/` directory. File mode stores the directory in `data/navigation-store.json`. Both modes use `data/guides.json`, `data/link-patrol.json` and `data/link-verifications.json` for guides, the automatic check setting and private network observations. Back up PostgreSQL separately when applicable. Preserve site IDs during a restore. Keep preview data and local sign-in files out of deployment packages.

For an existing PostgreSQL installation, run the following with the deployment database configuration before switching to the new application. It adds three nullable columns. Skip this in file mode. For a new database, follow the [deployment guide](../DEPLOY.en.md).

```sh
npx prisma db execute --schema prisma/schema.prisma --file prisma/upgrade-link-presentation.sql
```
