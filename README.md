<h1 align="center"><img src="app/icon.svg" width="32" height="32" alt="" />&nbsp; Nav Atlas</h1>

<p align="center">A self-hosted directory for the sites you keep coming back to.<br/>Collect links, write guides and publish in English and Chinese.</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
  &nbsp; / &nbsp;
  <a href="#quick-start">Quick start</a> · <a href="docs/studio.en.md">Editor’s guide</a> · <a href="DEPLOY.en.md">Deploy</a>
</p>

![Nav Atlas on desktop and mobile: a featured guide in light mode and a film diary recommendation in dark mode](docs/images/directory-en.webp)

Can’t remember the name of that film site? Press <kbd>/</kbd> and search for **film diary**. Use the arrow keys to pick a result and <kbd>Enter</kbd> to open it.

## Air mail

Tap the cat for your daily delivery. Unwrap a site, bookmark it or choose **Another gift**. Look out for a starlight parcel and seasonal decorations.

Leave the desktop homepage idle for a little while and the pilot may land beside a site. Click the cat there to unwrap that very site. **Saved sites** lives inside the gift window. Bookmarks stay in this browser as site IDs.

<p align="center">
  <img src="docs/images/air-mail-en.gif" width="800" alt="The cat flies in, drops a parcel and reveals Letterboxd in a burst of confetti." />
</p>

## From bookmarks to guides

**Lime posters** open individual sites. **Blue posters** open guides you write. For example, *Does your indie game cover work as a thumbnail?* brings together four sites, with a note on when to use each one.

![Nav Atlas Studio: add a URL, write a guide and preview the homepage lineup](docs/images/studio-en.webp)

- **Collect.** Paste a URL or import browser bookmarks. Review suggested titles, descriptions and categories. Choose artwork or let Nav Atlas match it. Optionally connect a model in Settings for bilingual copy and category suggestions.
- **Publish.** Arrange sites in a guide, explain your picks and preview both languages. Edit the next draft while the current edition stays live.
- **Maintain.** Review missing pages separately from network timeouts. Compare manual checks across networks before removing a link. Check your sitemap and read Search Console CSV reports locally in your browser.

## Quick start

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

1. Create a category, then paste a URL into **Overview → Add site**.
2. Choose the category, review **Autofill** and enable **Feature on home**. Save and refresh the homepage.
3. To publish your first guide, go to **Guides → New guide** and select sites from your directory. The public **Guides** link appears after you publish.

## Deployment

Run one instance with [Docker Compose or 1Panel](DEPLOY.en.md). The [image workflow](.github/workflows/publish-image.yml) publishes `ghcr.io/lottshin/nav-atlas:latest` and a commit tag on pushes to `main`.

**Keep a persistent volume at `/app/data`** for guides, settings for link checks and manual observations, even with PostgreSQL. Before updating an existing installation, see [upgrades and rollbacks](DEPLOY.en.md#upgrades-and-rollbacks).

## Development

Next.js App Router · React · TypeScript · NextAuth · Prisma

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

[Brand guide](BRAND_GUIDE.md) · [Interface guide](design-system/MASTER.md) · [Editor’s guide](docs/studio.en.md) · [Deployment guide](DEPLOY.en.md)
