<h1 align="center"><img src="app/icon.svg" width="32" height="32" alt="" />&nbsp; Nav Atlas</h1>

<p align="center"><strong>A collection of little-known corners of the web.</strong><br/>A self-hosted directory that turns bookmarks into guides in English and Chinese.</p>

<p align="center">
  <a href="https://nav.lshinve.top/"><strong>Live demo · 众所周知导航 ↗</strong></a> &nbsp; · &nbsp;
  <a href="https://github.com/lottshin/nav-atlas/releases/latest">Latest release</a> &nbsp; · &nbsp;
  <a href="DEPLOY.en.md#install-with-docker">Install with Docker</a>
</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
  &nbsp; / &nbsp;
  <a href="#quick-start">Quick start</a> · <a href="docs/studio.en.md">Editor’s guide</a> · <a href="DEPLOY.en.md">Deploy</a>
</p>

![Nav Atlas on desktop and mobile: a featured guide in light mode and the guide library in dark mode](docs/images/directory-en.webp)

Need a palette for a poster? Press <kbd>/</kbd> and type **design color**. A site can match “design” in its category and “color” in its description. Pick a result with the arrow keys and press <kbd>Enter</kbd> to open it. On mobile, swipe to turn the page.

## Air mail

Tap the cat or pull the paper plane and release it for your daily delivery. Unwrap a site, bookmark it or choose **Another gift**. Look out for a starlight parcel and seasonal decorations.

Leave the desktop homepage idle for a little while and the pilot may land beside a site. Click the cat there to unwrap that very site. Open **Saved sites** inside the gift window. Bookmarks stay in this browser as site IDs.

<p align="center">
  <img src="docs/images/air-mail-en.gif" width="800" alt="The cat flies in, drops a parcel and reveals SimilarSites in a burst of confetti." />
</p>

## From bookmarks to guides

**Lime posters** open individual sites. **Illustrated guide covers** open guides you write. Pick one of 12 illustrations and four inks or let the title choose for you. For example, *Does your indie game cover work as a thumbnail?* brings together four sites, with a note on when to use each one.

![Nav Atlas Studio: batch intake, guides and the homepage lineup](docs/images/studio-en.webp)

<details>
<summary>See the paper plane pilot on all 12 guide covers</summary>

![Twelve illustrations of the pilot playing games, making films, reading and more](docs/images/guide-covers.webp)

</details>

1. **Collect.** Paste up to 20 URLs at once or import browser bookmarks. Review categories and descriptions, choose from 168 illustrations and save only the sites you select.
2. **Write.** Start with a question, order the sites and explain what to do at each step. An optional AI connection can draft copy in both languages. Edits stay private until you publish.
3. **Share.** Readers can copy a link in their chosen language, save a portrait poster with a QR code or download the landscape card used in link previews.

## Find your next guide

Visitors searched for *sound effects* and found nothing. Was the entire directory missing a resource, or did they search within one category? **Analytics** separates those cases. Open **Plan a guide** to check the catalog, add missing resources or draft a guide from existing sites. Review AI selections and copy before saving.

<details>
<summary>See seven days of activity and click sources (sample data)</summary>

![Analytics in dark mode with daily trends, popular sites and click sources](docs/images/traffic-en.webp)

</details>

| Task | In the editor |
| --- | --- |
| Organize | Drag sites across pages, move a group or change featured status. Undo after saving. |
| Check links | Distinguish missing pages from restricted access, timeouts and missing icons. Compare networks manually. Checks never remove sites automatically. |
| Recover | Restore sites and empty categories from trash for 30 days. Preview conflicts before restoring from daily or pre-import snapshots. |

## From an empty directory to a first poster

Name a category in Studio, paste a URL and review the result. Your first site is featured by default. Switch that off for a plain listing, or start by importing your bookmarks.

![Creating a Design category, saving a site and previewing the homepage](docs/images/start-en.gif)

## Where do visitors come from? Which pages need work?

- **Analytics** separates page views, visits and unique browsers. The Audience tab shows returning visitors, peak hours and devices. Optional location reporting works with DB-IP Lite without an account.
- **Search & SEO** reads Search Console exports to surface pages with impressions but few clicks. Match non-indexing examples against the current sitemap and open the corresponding category or guide editor. CSV files stay in the current tab.

[How the metrics and imports work →](docs/studio.en.md)

## Quick start

**Deploy on a server** · Use Linux amd64 with Docker Compose v2, OpenSSL and tar. Extract the `*-install.tar.gz` archive from the [latest release](https://github.com/lottshin/nav-atlas/releases/latest) or clone this repo. From `deploy/`, replace the example URL:

```sh
sh atlas.sh install https://nav.example.com
```

The default is the tested `latest` image. To pin a release, append `ghcr.io/lottshin/nav-atlas:1.4.1` after the URL. Proxy HTTPS to `127.0.0.1:3000` and sign in at `/admin` as `admin` with the password generated in `production.env`. Use `sh atlas.sh update` for upgrades or `sh atlas.sh rollback` to restore the previous image. [Offline installation and other deployment options →](DEPLOY.en.md)

### Local development

Use Node.js 22 (22.12 or later) and npm. The default file store needs no database.

```sh
git clone https://github.com/lottshin/nav-atlas.git
cd nav-atlas
cp .env.example .env.local
npm ci
```

In PowerShell, use `Copy-Item .env.example .env.local` for the copy step.

Before starting, edit [the values](.env.example) in `.env.local`. Set `ADMIN_USERNAME` and a unique `ADMIN_PASSWORD` (12+ characters). Use `openssl rand -hex 32` to generate `AUTH_SECRET`. Keep `NAV_STORAGE_MODE=file` and leave `JOB_RUNNER_SECRET` empty unless you use the internal job endpoints. Scheduled link checks work without it.

```sh
npm run dev
```

Open [the directory](http://localhost:3000) and sign in at [`/admin`](http://localhost:3000/admin). **New installs start empty.** The screenshots show an example collection.

1. Create a category, then paste a URL on **Overview** to start the lookup.
2. Review the category, description and illustration. Leave **Feature on home** on, save and choose **View homepage**.
3. To publish your first guide, go to **Guides → New guide** and select sites from your directory. The public **Guides** link appears after you publish.

## Deployment

Set `NAV_PUBLIC_URL` to your public HTTPS origin so QR codes and social previews use the right domain. Run a single instance using the [published image or a build from source](DEPLOY.en.md#start-the-application). The [image workflow](.github/workflows/publish-image.yml) publishes `ghcr.io/lottshin/nav-atlas:latest` and a commit tag on pushes to `main`.

**Keep a persistent volume at `/app/data`** for guides, link check settings, analytics and recovery snapshots, even with PostgreSQL. Before updating an existing installation, see [upgrades and rollbacks](DEPLOY.en.md#upgrades-and-rollbacks).

## Development

Next.js App Router · React · TypeScript · NextAuth · Prisma

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

[Brand guide](BRAND_GUIDE.md) · [Interface guide](design-system/MASTER.md) · [Editor’s guide](docs/studio.en.md) · [Deployment guide](DEPLOY.en.md)
