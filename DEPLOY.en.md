# Deploy Nav Atlas

**English** · [简体中文](DEPLOY.md) &nbsp; / &nbsp; [README](README.md) · [Editor’s guide](docs/studio.en.md) · [Upgrades and rollbacks](#upgrades-and-rollbacks)

One long-running Node.js process serves the directory, the admin area and optional scheduled link checks. The default file store needs no database. For a fresh install, prepare the data directory and settings below, then choose a deployment method. Already running Nav Atlas? Go to [upgrades and rollbacks](#upgrades-and-rollbacks).

## Prepare the host

The [Compose file](docker-compose.yml) uses paths relative to the checkout. If you already have a working installation, keep your current paths and make sure the new container mounts the same data.

```text
/opt/nav-website/
├── app/                     # Source checkout, only if building locally
└── shared/
    ├── data/                # Read/write mount at /app/data
    └── env/production.env    # Runtime configuration outside the checkout
```

Choose a location your deployment account can write to. The examples use `/opt/nav-website`. The image runs as the non-root `node` user, typically UID and GID 1000 on Linux.

```sh
mkdir -p /opt/nav-website/shared/data /opt/nav-website/shared/env
sudo chown 1000:1000 /opt/nav-website/shared/data
```

Create `shared/env/production.env` from the [production template](.env.production.example) and replace the placeholders. In 1Panel you can set the same variables directly on the container.

| Variable | Value |
| --- | --- |
| `NAV_STORAGE_MODE` | Start with `file`. For PostgreSQL, set this to `database` and supply `DATABASE_URL`. |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Credentials for `/admin`. |
| `AUTH_SECRET` | Session secret. Generate one with `openssl rand -hex 32` and keep it across upgrades. |
| `NEXTAUTH_URL` | Public origin, for example `https://nav.example.com`. |
| `NAV_PUBLIC_URL` | Optional. Canonical links, social images and the sitemap use this origin, falling back to `NEXTAUTH_URL`. |
| `JOB_RUNNER_SECRET` | A separate secret for the internal task runner and favicon cache cleanup endpoints. |

On first read, file mode creates an empty `navigation-store.json` if none exists. To move an existing directory, stop the old process, copy the **entire** `data/` folder and check that the container user can read and write every file.

## Start the application

### Option A · Use the GHCR image in 1Panel

Check that the image tag you need has been published. For a private image, sign in to GitHub Container Registry with an account that can pull the package. In 1Panel, use the following container settings:

| Setting | Value |
| --- | --- |
| Image | `ghcr.io/lottshin/nav-atlas:latest`. Pin a release or commit tag in production. |
| Port | Host `127.0.0.1:3000` → container `3000` |
| Volume | `/opt/nav-website/shared/data:/app/data` |
| Environment | Load `production.env` or supply the variables above. |
| Restart policy | `unless-stopped`, one instance |

The [image workflow](.github/workflows/publish-image.yml) publishes `latest` and `sha-<short-commit>` on pushes to `main`. A version tag such as `v1.2.3` publishes `1.2.3`, `1.2` and `1`. **Publishing an image does not update the running container on your server.**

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

Enable HTTPS for your domain in 1Panel or Nginx. A proxy running on the host should forward requests to `http://127.0.0.1:3000`. If the proxy runs in another container, put both services on the same Docker network and use the app’s service name, for example `http://nav-website:3000`.

For Nginx on the host, add this block to the HTTPS server configuration:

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
4. To schedule checks, enable them under **Link checks**. They are off by default. Once enabled, the Node.js process checks up to eight sites due for review every five minutes. No cron job is required.

## Upgrades and rollbacks

1. Record the current image tag or commit. Pause writes and back up `shared/data/` and `shared/env/production.env`. If you use PostgreSQL, back up the database as well and check the schema instructions below.
2. **Image:** pull the target image and recreate the container with the same mounts and settings. **Source:** run `git pull --ff-only` in `app/`, then `docker compose up -d --build`.
3. Verify sign-in, sites, guides and the sitemap. To roll back, stop the new container and switch to the previous image or commit. If data restoration is necessary, restore the files and database from the same point in time before restarting.

**Back up `data/` in both storage modes.** In file mode, `navigation-store.json` holds sites, categories and settings. Both modes store guides and drafts in `guides.json`, the scheduler preference in `link-patrol.json` and manual network observations in `link-verifications.json`. Favicon preferences and cached icons live here too. An admin export is only a partial backup. Run one writer per data directory.

### Optional · PostgreSQL

Provision PostgreSQL separately. The bundled Compose file starts only the application. Run the following commands from a **source checkout after `npm ci`**, with `DATABASE_URL` pointing to the target database. The production image omits the full development toolchain.

- **Empty database:** run `npm run db:push` to create the schema.
- **Existing installation with the older schema:** after taking a backup, apply the [upgrade script](prisma/upgrade-link-presentation.sql) before switching to the new app. It adds three nullable fields: `titleEn`, `descriptionEn` and `coverUrl`.

```sh
npx prisma db execute --schema prisma/schema.prisma --file prisma/upgrade-link-presentation.sql
```

Skip these commands in file mode. Changing `NAV_STORAGE_MODE` does not move sites or categories between stores. Preserve site IDs during migration so existing guides can still resolve their references.
