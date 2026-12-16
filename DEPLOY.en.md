# Deploy Nav Atlas

**English** · [简体中文](DEPLOY.md) &nbsp; / &nbsp; [README](README.md) · [Editor’s guide](docs/studio.en.md) · [Upgrades and rollbacks](#upgrades-and-rollbacks)

One long-running Node.js process serves the directory, the admin area and optional scheduled link checks. The default file store needs no database. For a fresh install, prepare the data directory and settings below, then choose a deployment method. Already running Nav Atlas? Go to [upgrades and rollbacks](#upgrades-and-rollbacks).

## Install with Docker

Use the [image-based Compose project](deploy/compose.yaml) on a Linux amd64 host with Docker Compose v2 (including `up --wait`), OpenSSL and tar. **Existing deployments:** keep your current configuration and mounts; see [upgrades](#upgrades-and-rollbacks). This helper creates a separate, empty directory service.

Extract the `*-install.tar.gz` archive from [Releases](https://github.com/lottshin/nav-atlas/releases) or clone the repository. From `deploy/`, substitute your own URL:

```sh
sh atlas.sh install https://nav.example.com
```

Sign in as `admin` with the generated password in the owner-only `production.env` file. Proxy HTTPS to `http://127.0.0.1:3000`; use `/admin` to sign in. For a different port, put `NAV_PORT=13000` in `.env` before installing. Docker stores the directory in the named volume `catalogue`. Do not run `down -v`.

| Operation | Run from the original deploy directory |
| --- | --- |
| Update to the tested main image | `sh atlas.sh update` |
| Use a specific version or registry | `sh atlas.sh update registry/path:version` |
| Restore the previous image | `sh atlas.sh rollback` |
| Check status and container health | `sh atlas.sh status` |

Run `sh atlas.sh help` to list commands. If the first pull fails after credentials are generated, keep `production.env` and retry with `sh atlas.sh update` or follow the offline update instructions below.

The default is `ghcr.io/lottshin/nav-atlas:latest`. Specify a custom image after the URL on install and on each update. The helper manages its own file-mode installation only. It pulls first and skips unchanged image IDs. Before switching it stops the old service, saves the data volume to `.state/previous-data.tar`, then waits for container health. Failed starts automatically restore the previous image. **Rolling back code never overwrites live data.** Only the last snapshot is kept. Back up the volume and deployment directory separately, particularly `production.env`.

### Offline installation

Download both archives, `image-digest.txt` and `SHA256SUMS` from the same release and transfer them to the server. Replace 1.4.0 with the actual version.

```sh
sha256sum -c SHA256SUMS
docker load -i nav-atlas-1.4.0-linux-amd64.tar.gz
tar -xzf nav-atlas-1.4.0-install.tar.gz
cd deploy
```

For a new site, run `sh atlas.sh offline ghcr.io/lottshin/nav-atlas:1.4.0 https://nav.example.com`. For an update run `sh atlas.sh offline ghcr.io/lottshin/nav-atlas:1.4.0` in the existing directory. Neither command pulls from a registry. If you manage the deployment yourself, use the imported tag in your existing configuration and keep the same mounts and environment variables.

## Prepare the host

The [Compose file](docker-compose.yml) uses paths relative to the checkout. If you already have a working installation, keep your current paths and make sure the new container mounts the same data.

```text
/opt/nav-website/
├── app/                     # Source checkout, only if building locally
└── shared/
    ├── data/                # Read/write mount at /app/data
    └── env/production.env    # Runtime configuration outside the checkout
```

Choose a location your deployment account can write to. The examples use `/opt/nav-website`. The image includes Node.js 22 and runs as the non-root `node` user, typically UID and GID 1000 on Linux.

```sh
mkdir -p /opt/nav-website/shared/data /opt/nav-website/shared/env
sudo chown 1000:1000 /opt/nav-website/shared/data
```

For a new installation, create `shared/env/production.env` from the [production template](.env.production.example). Set your admin credentials, session secret and public origin. You can also supply the same environment variables at container startup. **Production startup fails if passwords or secrets are too short, reused or set to sample values.**

| Variable | Value |
| --- | --- |
| `NAV_STORAGE_MODE` | Start with `file`. For PostgreSQL, set this to `database` and supply `DATABASE_URL`. |
| `NAV_INTAKE_DNS_PROXY` | Optional. If a local proxy returns only synthetic addresses in `198.18.0.0/15`, set its loopback URL (e.g. `http://127.0.0.1:7897`) and restart. For HTTPS intake and link checks on the default port: the proxy carries a hostname-only Cloudflare DNS query. The app checks the resulting public IPs and connects directly. This is independent of model proxy settings. |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Credentials for `/admin`. Use a unique password of at least 12 characters, different from the username. |
| `AUTH_SECRET` | A separate session secret of at least 32 characters. Generate one with `openssl rand -hex 32`. |
| `NEXTAUTH_URL` | Public origin, for example `https://nav.example.com`. |
| `NAV_PUBLIC_URL` | Optional. Canonical links, social images and the sitemap use this origin, falling back to `NEXTAUTH_URL`. |
| `JOB_RUNNER_SECRET` | Leave blank to disable the internal task runner and favicon cache cleanup endpoints. To use them, generate a separate key of at least 32 characters. |
| `NAV_TRUST_PROXY` | Defaults to `false`, with one shared rate limit for failed logins. Set to `true` for per-IP limits only if a trusted proxy overwrites `X-Real-IP` and clients cannot bypass it to reach the app directly. |
| `NAV_MODEL_PROXY`, `NAV_MODEL_PROXY_BASES` | Optional. Leave unset for normal DNS. If a local proxy synthesizes addresses in `198.18.0.0/15`, set a loopback CONNECT proxy (e.g. `http://127.0.0.1:7897`) and a comma-separated list of exact HTTPS bases (e.g. `https://gateway.example/v1`). Restart the app. In Docker, loopback refers to the container itself. Only model discovery and generation use this route, never ordinary site fetches. |

Admin sessions last 12 hours. Changing the username, password or session secret invalidates existing sessions.

On first read, file mode creates an empty `navigation-store.json` if none exists. To move an existing directory, stop the old process, copy the **entire** `data/` folder and check that the container user can read and write every file.

## Start the application

### Option A · Use a prebuilt image

Check that the image tag you need has been published. For a private image, sign in to GitHub Container Registry with an account that can pull the package. Run the image directly or add it to your existing deployment with these settings:

| Setting | Value |
| --- | --- |
| Image | `ghcr.io/lottshin/nav-atlas:latest`. Pin a release or commit tag in production. |
| Port | Host `127.0.0.1:3000` → container `3000` |
| Volume | `/opt/nav-website/shared/data:/app/data` |
| Environment | Load `production.env` or supply the variables above. |
| Restart policy | `unless-stopped`, one instance |

The [image workflow](.github/workflows/publish-image.yml) publishes `latest` and `sha-<short-commit>` on pushes to `main`. A version tag such as `v1.2.3` publishes `1.2.3`, `1.2` and `1`. **Publishing an image does not update the running container on your server.**

#### Optional: mirror to Alibaba Cloud Container Registry

If GHCR downloads are slow, enable the [mirror workflow](.github/workflows/mirror-acr.yml). In GitHub **Settings → Secrets and variables → Actions**, add repository secrets `ACR_USERNAME` and `ACR_PASSWORD` for a registry login with push access. Then set the repository variable `ACR_IMAGE` to the full public registry address, e.g. `<host>.cr.aliyuncs.com/<namespace>/<repository>`, without a protocol or tag. The workflow skips mirroring if this variable is unset.

Run **Mirror verified image to Alibaba Cloud** manually once after setup. On subsequent pushes to main, the mirror waits for CI and GHCR publication to succeed for the current commit and verifies the revision and digest before promoting `latest`. Pull `sha-<short commit>` from the mirror on the server; private repositories also require pull credentials. Mirroring does not replace running containers.

Use Personal Edition for development and testing only. For production choose GHCR, an offline bundle or your own production registry. The runner stages the Linux amd64 image locally before uploading and checking the platform digest. Build attestations stay on GHCR; compare the amd64 manifest digest, not the full GHCR index.

### Publishing a release

Wait for [Publish GHCR image](.github/workflows/publish-image.yml) on main to pass CI, a fresh install, an upgrade, a persistence check and both manual and failure-triggered rollback tests. Check that the version in `package.json` is new, then push a matching `vX.Y.Z` tag on that commit. The [release workflow](.github/workflows/release.yml) reuses the same image, checks the revision, version and digest, and creates a GitHub Release with an installer, offline image and SHA-256 checksums. Do not backfill older tags over newer major/minor aliases.

### Option B · Build from source

The bundled Compose configuration builds the local [Dockerfile](Dockerfile). Once the data directory and environment file are in place, run:

```sh
git clone https://github.com/lottshin/nav-atlas.git /opt/nav-website/app
cd /opt/nav-website/app
docker compose up -d --build
docker compose ps
docker compose logs --tail=50
```

## Connect your domain and verify the installation

Enable HTTPS for your public domain. A proxy running on the host should forward requests to `http://127.0.0.1:3000`. If the proxy runs in another container, put both services on the same Docker network and use the app’s service name: `http://nav-atlas:3000` for the image-based Compose file or `http://nav-website:3000` for the source build.

Preserve the original host and protocol. For visitor locations, the proxy must also overwrite `X-Real-IP` with the verified client address. Leave `NAV_TRUST_PROXY=false` if you cannot verify it.

For example, if Nginx receives HTTPS directly on the host, use this server block:

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

1. Open `/` and switch languages. The browser tab should read “众所周知” in Chinese and “As we all know” in English.
2. Sign in at `/admin`, add a category and a site, then restart the container. If those changes disappear, inspect the volume path and permissions.
3. Check the public origin in `/robots.txt` and `/sitemap.xml`. Review the sharing preview under **SEO & traffic**. Recreate the container after changing environment variables.
4. To schedule checks, enable them under **Link checks**. They are off by default. Once enabled, the Node.js process checks up to eight sites due for review every five minutes. This requires neither cron nor `JOB_RUNNER_SECRET`.

## Upgrades and rollbacks

1. Record the current image tag or commit. Pause writes and back up `shared/data/` and `shared/env/production.env`. If you use PostgreSQL, back up the database as well and check the schema instructions below.
2. Compare existing credentials with the [configuration requirements](#prepare-the-host). Replace only values that fail validation. Clear any old `JOB_RUNNER_SECRET` placeholder if you do not use the internal endpoints. **Never overwrite existing settings or data with templates or demo content.**
3. **Image:** pull the target image and recreate the container with the original mounts and updated settings. **Source:** run `git pull --ff-only` in `app/`, then `docker compose up -d --build`.
4. Verify sign-in, sites, guides and the sitemap. To roll back, stop the new container and switch to the previous image or commit. If data restoration is necessary, restore the files and database from the same point in time before restarting.

**Back up `data/` in both storage modes.** In file mode, `navigation-store.json` holds sites, categories and settings. Both modes store guides and drafts in `guides.json`, the scheduler preference in `link-patrol.json` and manual network observations in `link-verifications.json`. Favicon preferences and cached icons live here too. An admin export is only a partial backup. Run one writer per data directory.

**Trash & backups** uses the same writable volume at `data/recovery/file/` or `data/recovery/database/`. The Node process checks at startup and hourly for a daily snapshot due after 24 hours. Keep 14 daily and 10 pre-import backups, plus manual snapshots until explicitly removed. Trash expires after 30 days. Download off-host copies separately; these snapshots do not cover server loss or replace a database dump.

Optional provider credentials are encrypted in `data/description-model.enc`, outside JSON exports. Reconfigure them after rotating `AUTH_SECRET`.

### Optional · PostgreSQL

Provision PostgreSQL separately. The bundled Compose file starts only the application. Run the following commands from a **source checkout after `npm ci`**, with `DATABASE_URL` pointing to the target database. The production image omits the full development toolchain.

- **Empty database:** run `npm run db:push` to create the schema.
- **Existing installation with the older schema:** after taking a backup, apply the [upgrade script](prisma/upgrade-link-presentation.sql) before switching to the new app. It adds four nullable fields: `titleEn`, `descriptionEn`, `coverUrl` and `illustration`.

```sh
npx prisma db execute --schema prisma/schema.prisma --file prisma/upgrade-link-presentation.sql
```

Skip these commands in file mode. Changing `NAV_STORAGE_MODE` does not move sites or categories between stores. Preserve site IDs during migration so existing guides can still resolve their references.

### Guide images

Set `NAV_PUBLIC_URL` to your public HTTPS origin. A published guide at `/guides/<slug>` serves its preview under `/guides/<slug>/print` and its poster at `?format=poster`. Allow crawlers to fetch the page and PNG without signing in. Docker installs Chinese and Latin fonts. For a bare Linux install, provide Noto Sans CJK and Liberation Sans (Debian: `fonts-noto-cjk fonts-liberation`).

### Optional visitor location

Open Analytics → Audience → Locations → Location settings. Detection checks trust and the current request header separately. Enable `NAV_TRUST_PROXY=true` only after verifying that the proxy overwrites `X-Real-IP` and cannot be bypassed. After editing the environment, restart the app or recreate the container, open the dashboard through the public domain and select **Check again**. Behind a CDN, configure client address handling first.

- **One-click setup**: choose **Install free database** to download [DB-IP City Lite](https://db-ip.com/db/download/ip-to-city-lite) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) without credentials. Allow outbound HTTPS to `download.db-ip.com` and reserve at least 160 MiB of temporary disk space plus runtime memory. The download continues in the background. The app verifies the database, activates it and checks daily for the next monthly edition. If this month's file is missing it tries the previous month. Keep the attribution links wherever these results are displayed.
- **Manual**: open Advanced settings to upload a DB-IP City Lite `.mmdb.gz`, a licensed GeoLite2 City or GeoIP2 City `.mmdb` or original MaxMind `.tar.gz` (160 MiB limit for both upload and database). The dashboard uploads in chunks and activates the validated database immediately. Alternatively place `/app/data/geoip/City.mmdb` on the persistent volume and restart.
- **Optional MaxMind updates**: a MaxMind account ID and license key are saved only after a successful GeoLite2 City download. Credentials are encrypted with a key derived from `AUTH_SECRET` at `data/geoip/maxmind.enc`. The scheduler checks every 24 hours on a half-hour timer. Allow HTTPS access to the MaxMind download service and its signed storage destination. Paid GeoIP2 City databases require manual updates. Disconnecting removes credentials but keeps the local database.
- **Test lookup**: the app runs a test after installation. Without a trusted public address it uses a sample. Test another address under Advanced settings. Real visits remain unlocated without proxy trust, a valid address and an installed database. Visitor IPs never go to MaxMind. Analytics stores no raw addresses or full user agents. Proxy logs are independent.
