[Project home](../README.md) · **English** / [简体中文](studio.md) · [Deployment](../DEPLOY.en.md)

# Nav Atlas editor’s guide

Open `/admin` and sign in with the `ADMIN_USERNAME` and `ADMIN_PASSWORD` set at deployment. New directories show a skippable three-step setup. Create a category, save your first site and preview the homepage, or start with **More tools → Import** if you have browser bookmarks.

Select **Quick find** or press `Cmd K` / `Ctrl K` to find a site by name or domain, or jump to an admin tool. Use arrows and Enter to open a result. Press `/` to focus search in the site list. Use `Cmd S` / `Ctrl S` to save in the site editor or settings.

## Browse and share

Swipe the results horizontally on mobile to change pages. Click the plane or pull sideways and release for a surprise. When a query returns nothing, alternatives come from the current catalog and filters. The search waits for input composition to finish.

On a published guide, **Share** offers a language-specific link, a 1080 × 1440 poster with a QR code, a 1200 × 630 landscape card and the system share sheet where available. The image route uses only published content. Withdrawing a guide disables both images. Set the correct public origin before distributing QR codes.

## Add your first site

1. On **Overview**, select **Create your first category**. Enter a name and save. Nav Atlas can generate the category address.
2. Return to **Overview**, paste a URL to start automatically, or type it and choose **Add site**. A bare domain gets HTTPS automatically. Adding a site from **Categories** preselects that category.
3. Review the name, category and description. Use **Autofill** to read the site again. Only the URL and category are required. If you leave the name blank, the domain becomes the name.
4. Turn on **Feature on home** to include the site in the homepage carousel. Check both languages in **Live preview**, then select **Create link**. The site is public as soon as you save.

### Add several sites

Paste a list on **Overview** or choose **Add multiple**. Use one URL per line, up to 20. Correct any highlighted lines, then choose **Prepare drafts**. Repeats are combined and existing sites skipped. If AI is enabled, each new site may use a model request. Pause stops the queue; a request already sent may still finish.

Check each category, bilingual summary and illustration. Supply missing names and categories before selecting a site. Incomplete summaries and read errors require manual selection. On mobile, swipe through the list and tap **Preview** for artwork. **Add selected** saves checked sites only. Resolve errors individually. Unsaved drafts last only for the current window.

**Sites** opens in **Categories**. Select a category name to work inside it, or switch to **All**. To delete an empty category, edit it and confirm deletion without retyping its name.

**Autofill** checks for duplicates before requesting the public page without its query string or fragment. It looks for a title, description and same-origin icon, and suggests a category. Retry updates automatic suggestions and preserves manual edits and preselected categories. **Undo autofill** restores only autofilled fields. If the page is unavailable and no usable details exist, the model call is skipped. Add a name or purpose and retry.

### Optional: AI assistance

Select **Set up AI** when assistance is off. Saved keys stay encrypted on the server; an empty field marked **Saved securely** reuses the stored key. To remove it, choose **Disconnect and clear settings**.

1. In **Settings → AI assistance**, select Chat Completions, Responses, Anthropic Messages or Gemini. Enter a public HTTPS base URL and key. Editing the URL keeps your input. Saved keys are reused automatically for the same endpoint. For a new path or protocol on the same host and port, select **Use saved key**. A different host or port requires a new entry.
2. During first setup, **Fetch models** can check the address before you enter a key. If the gateway requires authentication, enter a key to list available models, or type a model ID. Listing alone does not prove generation works. For synthetic DNS addresses, see the model proxy settings in the [deployment guide](../DEPLOY.en.md).
3. **Test connection** drafts a sample using your unsaved form. Check the bilingual result and elapsed time before saving. Both testing and generation may incur provider charges. Fetching and testing do not change the stored configuration.
4. **Autofill** uses the domain, site name, page title, description and existing category names. Review suggestions before saving. **Generate copy** or **Shorten copy** only changes descriptions and previews replacements first.

Copy covers one purpose in one sentence per language. The limits are 32 Chinese characters and 16 English words within 100 characters. Invalid drafts are rewritten once and skipped if still invalid. If the provider is unavailable, Autofill tries a short first sentence or a topic label. Handwritten text is never truncated.

| To change | Where to look |
| --- | --- |
| English name and description | Open **English copy**. Without a model, suggestions come from the page, existing translations or keywords. The public site uses your English copy first, then built-in translations, then the original text. |
| Cover | Under **Cover**, pick a suggestion or open **Illustrations** to browse 168 prints by subject. Search in English or Chinese (try “podcast”). Click **Apply** and save the site. You can switch back to automatic matching anytime. An HTTPS image URL or local static path such as `/covers/example.webp` takes priority. If it fails to load, the illustration appears. |
| Site icon | Leave **Display → Site icon** blank for automatic discovery, or paste an icon URL. **Choose image** accepts PNG, JPEG and WebP up to 2 MB. Your browser resizes it to a 64 × 64 PNG and saves it with the site. Select **Reset to auto** and save to remove it. |
| Display order | **Display → Order** puts lower numbers first. Edit both labels here and check the list preview. |

Your draft stays in place when you switch sections. On phones, use **Preview** to see the poster and **Edit** to return. Saving an invalid field takes you back to the relevant section.

In **Settings → General**, leave the description blank for localized defaults. A custom description applies to both languages. Use **Preview** on phones to check the homepage and search snippet. Under **AI assistance**, **Current setup** shows the saved connection; the writing test uses the values in the form.

Site icons and poster covers are separate. Cached icons stay visible during background refreshes. Select sites to refresh their icons in bulk. If both the server and browser fail to fetch an icon, the directory shows fallback art. This does not mean the site is offline. Choose a local image for a consistent icon across networks.

**Overview** previews the first four featured items, including guides. Open **Featured** for all featured sites. Manage featured guides separately in **Guides**.

### Organize sites and categories

Choose **Reorder categories** under **Sites** to arrange the public navigation. Open **All**, a category or **Featured** to reorder sites. Clear filters and selections and return to the default sort first. The dialog includes every page in that scope. Reordering a category or featured list swaps only those slots. The default listing follows manual order, and the carousel uses the same order for featured sites.

Drag a handle or focus it and use ↑ / ↓ to move one step, Home / End to move to either end. Use Cmd/Ctrl + Z to undo and add Shift to redo. **Save order** or Cmd/Ctrl + S applies changes. After saving an order, moving sites or changing featured status, the notification offers **Undo** for ten seconds. Deletions cannot be undone.

**Sites** shows 25 filtered results per page. Bulk actions affect **only the selected rows on the current page**. Choose **Move** in the bottom toolbar and pick a category. For a mixed selection, **Featured** offers both actions. Esc closes the menu, then clears the selection. Move all sites out of a category before deleting it. Keep the existing address when renaming a category so old links still work.

Select one or more sites and choose **Delete** to review affected published guides and how many sites each would retain. **If any guide would lose its last site, the entire deletion is blocked.** Open the guide by name, replace the site and choose **Publish edits**, or **Unpublish** the guide. Saving a draft alone leaves the public version unchanged. **Move to trash** checks again and asks you to review any changes.

### Trash & backups

Open **Trash & backups** to find deleted sites and empty categories for 30 days. Search by title, domain or category. **Restore** previews missing categories, URL conflicts and sites that will be public again. Original IDs reconnect references still present in guides. Removing an item from trash does not remove independent backups.

**Back up now** creates a manual snapshot. Keep the latest 14 daily and 10 pre-import snapshots; manual backups remain until you delete them. Online restore adds missing sites and categories only. It skips existing IDs, duplicate URLs and conflicting category names or slugs. Download JSON for a copy including guide drafts, live guides and site settings. Model keys are excluded. For a full disaster recovery plan, see the deployment guide.

The public directory usually shows nine entries on the desktop homepage, seven on category pages and six on phones. File storage reuses a snapshot until the file changes. Saved changes appear on the next read. The server searches both languages, use cases and tags. Measure response times with your own catalog as it grows.

## Publish a guide

With a model configured, order your sites and choose **Fill blanks with AI** to draft missing bilingual titles, introductions and recommendations. You can also generate, rewrite or translate individual fields. English suggestions are capped at 12, 52 and 34 words respectively; Chinese suggestions at 26, 100 and 68 characters. Manual edits keep the original editor limits.

Each batch covers up to eight fields. The editor shows the batch count before a multi-batch request. The model sees guide copy and the selected sites’ names, uses and order. Stopping discards the in-flight result and skips later batches. Check the suggestions to apply, then review or undo before saving. Only publishing updates the public guide. Separate drafting actions are available for category and homepage descriptions.

A guide answers a question using sites already in the directory. For example, a guide to designing a first game cover might start with a visual reference library, then explain how to use a layout tool.

1. Go to **Guides → New guide**. Enter a title and introduction. Under **Options: English copy and address**, add English text and an optional address. Leave the address blank to generate one.
2. Choose 1–60 sites under **Add from sites**. The picker excludes selected sites and shows up to 25 per page. Search or use the left and right arrows to browse. Fill in **Why this site?** for each one and use the up and down arrows to set the reading order. **Cover and poster** lets you choose an illustration and ink. Automatic choices follow the title and stay in place when you reorder sites.
3. Select **Preview** to check the article or **Preview banner** to see the homepage treatment in either language. Neither action publishes anything.
4. Turn on **Feature on homepage** if you want a banner, then select **Publish**. Use **View live** to open `/guides/<slug>`.

| Action | What visitors see |
| --- | --- |
| Save draft | A new guide stays private. If a guide is already public, readers still see its last published version. |
| Publish / Publish edits | The guide appears at `/guides`. Featured guides appear before individual sites, most recently published first. |
| Turn off **Feature on homepage** and publish edits | The banner disappears. The guide remains available in the list and at its original URL. |
| Unpublish | The public version disappears and the draft remains. Unpublish before changing a published guide’s address. |

Guides reference sites by ID. Changes to a site carry through to its guides. Deleted sites disappear from those guides. Older guides with no remaining sites stay hidden. The public **Guides** link appears beside the brand as long as at least one guide is available.

### Recover unsaved edits

When you see **Edits kept in this tab only**, you can refresh or navigate away and reopen the guide in the same tab during the same sign-in session. **Discard edits** clears the temporary copy. **Choose Save draft before closing the tab, signing out or switching devices.**

If someone saved a newer version in another window, choose **Restore edits** to continue with this tab’s copy or **Use latest** to discard it and keep the server version. Neither option publishes the guide.

## Branding, sharing and search

Use **Settings** to change the Chinese and English brand text, headline, featured label, site name, description, footer quote and dashboard name. **First visit theme** applies until the visitor chooses a theme.

**The public browser tab always reads “众所周知” in Chinese and “As we all know” in English.** Changing the homepage headline does not change the tab title. Social previews can include the specific page name. The search preview is illustrative. The share images are `app/opengraph-image.png` and `app/twitter-image.png`.

### Review what search engines can discover

1. Set the public origin, for example `NAV_PUBLIC_URL=https://nav.example.com`. The fallback is `NEXTAUTH_URL`. Both should use your public HTTP(S) origin in production. Keep local previews on a loopback address and never submit that address to search engines.
2. Open **Search & SEO → Site health → Content review**. Look for empty categories and missing or duplicate descriptions. Use **View XML** to check `/sitemap.xml`, then inspect `/robots.txt` and the share image before submitting your production sitemap.
3. The sitemap includes the homepage, nonempty categories and their pages, public guides and the guide list, tags in use, and published collections and saved views with results. It excludes external destinations, drafts, admin routes, APIs and internal search results.

The full catalog lives behind sign-in at **More tools → Site index** (`/admin/directory`). The old `/directory` route permanently redirects to the homepage. Admin pages, APIs and internal search results are marked noindex. The admin area also requires authentication and permission checks.

### Review on-site analytics

Open **Analytics** (`/admin/traffic`). Choose 7, 30 or 90 days and select a metric for daily values. Views count displayed public pages, not unique visitors. In **Engagement**, open a top site to edit it or a term to search Sites. **Unanswered searches** distinguishes historical sitewide and filtered misses and checks the leading terms against today's catalog.

- **Page views (PV)** count each public page load or refresh. **Visits** start after a gap of at least 30 minutes between views. **Visitors (UV)** estimate distinct browsers. The chart deduplicates daily and the total deduplicates across the selected period. One browser viewing three pages on Monday and two on Tuesday in two visits counts as five views, two visits and one visitor.
- **Incoming traffic** groups visits by the first entry point. A fixed `?utm_source=shinve` tag identifies the portfolio. Missing referrers are direct or unknown. **Outbound click sources** show where readers opened a listed site.
- Only the main search box counts, after a response and about a second of inactivity, Enter or a result click. Sensitive-term filtering is heuristic. Up to 1,000 distinct terms are kept per day; totals include overflow.
- Daily aggregates use UTC+8 in `data/traffic/<mode>/`. Writes rotate files older than 90 days. Local storage holds a 90-day random token and the last view time. The server updates a distinct-count sketch without persisting tokens, IPs, referrer URLs or individual events. Different browsers, cleared storage and expiration can count separately. Older views and views without storage do not contribute to visits, UV or referrals.
- DNT and GPC are respected. New data excludes admin pages, prefetches, signed-in admins and recognizable automation. Bot filtering is best effort. Historical counts are unchanged.

### Turn search gaps into guides

Open **Analytics → Engagement → Plan a guide** or select an unanswered term. Check existing sites first. Suggestions distinguish filtered misses from sitewide gaps. You can also type your own topic. Local checks need no key. **Analyze with AI** sends the selected topic and up to 48 candidate names and descriptions to the configured provider, not the search log. The model proposes a collection direction and up to four existing sites. Select at least two, review the draft and choose **Save & edit**. Publication is separate. If the list is too short, collect more relevant sites first.

### Audience

Choose 7, 30 or 90 days under Analytics → Audience. Only views recorded with this feature have profile data. The heatmap groups views by weekday and hour in UTC+8. Hover, tap or use the arrow keys to inspect counts. Device, OS and browser estimates use browser information and count page views. New and returning visitor estimates deduplicate browsers over the full period. A browser first seen in that period stays in the new group. With storage disabled, only view-based metrics apply.

The world map groups countries and regions. The China view groups provincial divisions. Percentages include unlocated views within the selected area. A network exit location is approximate. Map outlines are simplified from Natural Earth 1:50m Admin 0 Countries and Admin 1 States and Provinces. Open **Location settings** under **Locations** to install DB-IP Lite without an account. The app tests it automatically. A sample result checks the database only. Advanced settings includes uploads, manual lookups and optional MaxMind credentials. [Local database setup](../DEPLOY.en.md#optional-visitor-location).

### Read actual search performance

Sitemap counts do not tell you how many pages search engines have indexed. To see impressions, clicks, click-through rates and average positions, export a Performance report from Google Search Console and unzip it. In **Search & SEO → Performance**, choose a queries, pages or dates CSV in English or Chinese, up to 5 MB. The report stays in this browser tab when switching between these three views. It is never uploaded or saved, and refreshing clears it.

With a public origin configured, page reports include only matching sitemap URLs. Overall CTR is total clicks divided by total impressions. The shortlist shows up to five rows with at least 20 impressions and either no clicks or below-average CTR, in descending order of impressions.

For **Search & SEO → Indexing**, export example URLs from a specific non-indexing group. Include URL and Last crawled or Reason. Choose the original group if the reason is missing. Preview or edit a matched page and recheck the live URL in Search Console. Absent rows and zero impressions do not establish indexing status.

## Check a site that won’t load

**Link checks** reports what the server can reach from its own network. Select **Check group** to process every page in batches of four, or **Recheck** for one site. Stop after the current batch or leave the page to skip later batches. Expand **Results** for HTTP status and connection failures. Checks never remove a site automatically.

| Result | What to do |
| --- | --- |
| HTTP 202 / 204 / 205 | Accepted or empty response. Check the content in a browser. |
| HTTP 404 / 410 | Verify the URL and check whether the page has moved or been removed. |
| Timeout, DNS, TLS, connection reset, too many redirects, restricted access or rate limiting | Try a different network. These results alone do not establish that a site is offline. |
| Private or reserved address | A local safety check stopped the request. The destination did not return an HTTP status for this check. |
| Details | The page responded. Review the missing title or icon. |

Open **Compare networks** and visit the same URL using **Mainland direct** and **Other network**. Record the results **manually**. Choose **Works** only after seeing the expected content, and **Not found** only after confirming the page is missing. Comparisons use observations for the same URL within the past 24 hours. Older records are for reference and can be cleared individually. Different results do not identify the cause, and two failed attempts still do not prove an outage.

**Automatic checks** are off by default. When enabled, one persistent Node process checks up to eight due sites every five minutes, four at a time. Unchecked sites come first, followed by the oldest checks. Reachable sites, including those missing only page details, are due after seven days. Failed requests are due after 24 hours. **Pause** leaves the current batch running. Use only one scheduler per data store.

## Import, back up and upgrade

**More tools → Page details** shows ten sites per page. Expand a site for details and errors. Retry targets failed fetches on the current page, even when icons are cached. A failed refresh keeps the most recent successful snapshot until the site URL changes. Database mode adds **Tags**, **Collections**, **Saved views** and **Jobs**.

- **Import** accepts browser bookmark HTML and older JSON exports. Bookmarks supply only the information in the file. JSON can also include `titleEn`, `descriptionEn`, `coverUrl` and `illustration`. Both .htm and .html are supported. The preview shows 10 sites per page and counts duplicates within the file and against existing sites.
- **Export data** includes drafts and published snapshots under `guides` in the JSON. Import brings in sites only; it cannot restore the complete installation.
- **Before upgrading**, back up and persist the entire `data/` directory. File mode stores the directory in `data/navigation-store.json`. Both modes use `data/guides.json`, `data/link-patrol.json` and `data/link-verifications.json` for guides, the automatic check setting and private network observations. Back up PostgreSQL separately when applicable. Preserve site IDs during a restore. Keep preview data and local sign-in files out of deployment packages.

For an existing PostgreSQL installation, run the following with the deployment database configuration before switching to the new application. It adds four nullable columns. Skip this in file mode. For a new database, follow the [deployment guide](../DEPLOY.en.md).

```sh
npx prisma db execute --schema prisma/schema.prisma --file prisma/upgrade-link-presentation.sql
```
