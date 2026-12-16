# Nav Atlas 部署指南

[English](DEPLOY.en.md) · **简体中文** &nbsp; / &nbsp; [项目首页](README.zh-CN.md) · [编辑与巡检](docs/studio.md) · [升级与回滚](#升级与回滚)

一台服务器、一个常驻的 Node 进程，就能运行前台、后台和可选的定时巡检。默认用文件存储，无需安装数据库。**先准备持久化目录和配置，再选一种启动方式。** 已在运行的站点请直接看[升级与回滚](#升级与回滚)。

## Docker 快速安装

首次安装使用独立的 [镜像版 Compose](deploy/compose.yaml)，不需要构建源码。需要 Linux amd64、Docker Compose v2（支持 `up --wait`）、OpenSSL、tar。已有部署请沿用原数据卷和环境配置，直接看[升级与回滚](#升级与回滚)，不要另建一份空目录。

从 [Releases](https://github.com/lottshin/nav-atlas/releases) 下载并解压 `*-install.tar.gz`，或克隆仓库。进入 `deploy/`，将域名改成自己的：

```sh
sh atlas.sh install https://nav.example.com
```

安装脚本会生成仅当前用户可读的 `production.env`。用户名是 `admin`，请在该文件中查看随机密码。将 HTTPS 站点反向代理至 `http://127.0.0.1:3000`，访问 `/admin`。如需改端口，安装前在该目录的 `.env` 单独一行写入 `NAV_PORT=13000`。数据保存在 Docker 命名卷 `catalogue`，不要执行 `down -v`。

| 操作 | 在同一个 deploy 目录执行 |
| --- | --- |
| 更新到通过测试的主线版本 | `sh atlas.sh update` |
| 指定版本或自己的镜像源 | `sh atlas.sh update 仓库地址:版本号` |
| 切回上一个镜像 | `sh atlas.sh rollback` |
| 查看状态和健康检查结果 | `sh atlas.sh status` |

运行 `sh atlas.sh help` 查看命令。首次启动时如果拉取失败，脚本已经生成了密码和密钥。保留 `production.env` 并运行 `sh atlas.sh update` 重试，或使用下方的离线更新命令。

默认源为 `ghcr.io/lottshin/nav-atlas:latest`。使用其他仓库时每次指定完整镜像地址。首次安装也可在域名后加镜像地址。更新脚本只管理自己的文件模式实例：先拉取，镜像 ID 相同就退出；有变化时暂停原容器，将数据卷保存为 `.state/previous-data.tar`，再等待新容器健康。失败自动切回原镜像。**回退只切程序，不覆盖数据。** 快照只保留最近一次；另外备份整个部署目录和持久卷，尤其是 `production.env`。

### 网络慢时离线安装

在能访问 GitHub 的电脑下载同一 Release 的两个压缩包、`image-digest.txt` 和 `SHA256SUMS`，传到服务器。以下以 1.4.1 为例，替换成实际版本：

```sh
sha256sum -c SHA256SUMS
docker load -i nav-atlas-1.4.1-linux-amd64.tar.gz
tar -xzf nav-atlas-1.4.1-install.tar.gz
cd deploy
```

首次安装运行 `sh atlas.sh offline ghcr.io/lottshin/nav-atlas:1.4.1 https://nav.example.com`。后续在原目录执行 `sh atlas.sh offline ghcr.io/lottshin/nav-atlas:1.4.1`，脚本不会联网拉取。如果原部署由你自行管理，导入镜像后，在原部署配置中改用对应的版本标签，保留原有挂载和环境变量。

## 准备数据和配置

以下示例沿用 [Compose 文件](docker-compose.yml) 的相对路径。已有安装可以继续使用原来的目录，关键是容器更新后仍挂载同一份数据。

```text
/opt/nav-website/
├── app/                     # 仅从源码构建时需要
└── shared/
    ├── data/                # 挂载到 /app/data，可读写
    └── env/production.env    # 容器运行时加载，保留在仓库外
```

首次安装时，选择部署账户可写的目录（示例使用 `/opt/nav-website`）。镜像内置 Node.js 22，以非 root 的 `node` 用户运行，通常对应 Linux 主机上的 UID/GID 1000。

```sh
mkdir -p /opt/nav-website/shared/data /opt/nav-website/shared/env
sudo chown 1000:1000 /opt/nav-website/shared/data
```

首次安装时，从[生产配置模板](.env.production.example) 新建 `shared/env/production.env`，填写登录信息、会话密钥和正式域名。也可以在启动容器时直接注入同名环境变量。**生产环境在启动时校验密码和密钥**，使用示例值、长度不足或重复使用会导致启动失败。

| 配置 | 用途 |
| --- | --- |
| `NAV_STORAGE_MODE` | 默认填 `file`。使用 PostgreSQL 时改为 `database`，再配置 `DATABASE_URL`。 |
| `NAV_INTAKE_DNS_PROXY` | 可选，正常 DNS 环境留空。若本机代理为网页域名只返回 `198.18.0.0/15` 虚拟地址，可设为本机回环代理地址（如 `http://127.0.0.1:7897`），重启生效。后台收录和链接巡检时仅对 HTTPS 标准端口启用：通过代理向 Cloudflare DNS 查询主机名，不发送路径或密钥；校验真实公网 IP 后直连网站。此项独立于模型代理。 |
| `ADMIN_USERNAME`、`ADMIN_PASSWORD` | 登录 `/admin` 的账户和独立密码。密码至少 12 个字符，不能与用户名相同。 |
| `AUTH_SECRET` | 独立的会话密钥，至少 32 个字符。可用 `openssl rand -hex 32` 生成。 |
| `NEXTAUTH_URL` | 填正式对外地址，例如 `https://nav.example.com`。 |
| `NAV_PUBLIC_URL` | 可选。规范网址、分享图和站点地图优先使用它，未填写时使用 `NEXTAUTH_URL`。 |
| `JOB_RUNNER_SECRET` | 默认留空，关闭内部任务和图标缓存清理接口。需要调用时，另生成至少 32 个字符的独立密钥。 |
| `NAV_TRUST_PROXY` | 默认 `false`，所有来源共用登录失败次数限制。仅当可信反向代理覆盖 `X-Real-IP` 且外部无法绕过它直连应用时，才可设为 `true`，按 IP 限速。 |
| `NAV_MODEL_PROXY`、`NAV_MODEL_PROXY_BASES` | 可选，普通部署留空。当服务器的代理软件把域名解析为 `198.18.0.0/15` 虚拟地址时，分别设置同一运行环境中的回环 HTTP CONNECT 代理（如 `http://127.0.0.1:7897`）和允许的完整 HTTPS 接口地址（如 `https://gateway.example/v1`，多个用逗号分隔）。重启后生效。容器的回环地址只指向当前容器。仅用于模型列表和生成，不代理站点抓取。 |

后台会话有效期为 12 小时。更改用户名、密码或会话密钥后，旧会话失效，需重新登录。

全新安装时，文件模式会在第一次读取目录时创建空的 `navigation-store.json`。要迁移已有内容，请先停掉旧进程，复制**整个** `data/`，并确认容器用户能读写所有文件。

## 启动应用

### 方式一 · 使用预构建镜像

可以直接启动容器，也可以把镜像加入已有编排。先确认所需镜像已发布；私有镜像需先登录有读取权限的 GHCR 账户。以下是运行单个实例所需的配置：

| 项目 | 值 |
| --- | --- |
| 镜像 | `ghcr.io/lottshin/nav-atlas:latest`，生产环境建议固定发布版本或提交标签 |
| 端口 | 宿主机 `127.0.0.1:3000` → 容器 `3000` |
| 数据卷 | `/opt/nav-website/shared/data:/app/data` |
| 环境 | 加载上一步的 `production.env` 或注入相同变量 |
| 重启策略 | `unless-stopped`，单实例 |

[镜像工作流](.github/workflows/publish-image.yml) 在 `main` 推送后发布 `latest` 和 `sha-<短提交号>`；推送语义版本标签（如 `v1.2.3`）则发布 `1.2.3`、`1.2` 和 `1`。**GitHub 发布镜像不会自动替换服务器上的容器。**

#### 可选：同步到阿里云容器镜像服务

服务器拉取 GHCR 较慢时，可以启用[镜像同步](.github/workflows/mirror-acr.yml)。在 GitHub 仓库 **Settings → Secrets and variables → Actions** 先添加两个仓库密钥 `ACR_USERNAME`、`ACR_PASSWORD`（使用有仓库推送权限的镜像服务登录名和访问密码），再添加仓库变量 `ACR_IMAGE`，值为阿里云仓库完整公网地址，形如 `<主机名>.cr.aliyuncs.com/<命名空间>/<仓库>`，不带协议或标签。未设置该变量时跳过同步。

首次配置后，在 Actions 手动运行 **Mirror verified image to Alibaba Cloud**。之后每次推送到 main，CI 与 GHCR 发布均成功后才同步当前提交，核对提交和镜像摘要，再更新阿里云的 `latest`。服务器可从该仓库拉取 `sha-<短提交号>`；私有仓库另需配置拉取授权。同步不负责替换线上容器。

个人版仓库只用于开发测试，正式部署可选择 GHCR、离线包或适用于生产的自有镜像仓库。工作流先将 Linux amd64 运行镜像下载到构建机，再上传并核对该平台的摘要。构建证明保留在 GHCR，因此应对比 GHCR 的 amd64 清单摘要，而非整个索引。

### 维护者发布版本

等待 `main` 上的 [Publish GHCR image](.github/workflows/publish-image.yml) 通过。它先运行 CI，再验证实际容器的安装、更新、持久化、手动回退和健康检查失败时的自动回退。确认 `package.json` 中的版本号没有发布过，再为该提交推送对应的 `vX.Y.Z` 标签。[Release 工作流](.github/workflows/release.yml) 复用这次构建，不重新打包源码；它检查镜像的提交标签、版本号和摘要，创建 GitHub Release、安装包、离线镜像及 SHA-256 校验清单。不要为旧版本补推标签覆盖更新的主次版本别名。

### 方式二 · 从源码构建

仓库中的 Compose 配置使用本地 [Dockerfile](Dockerfile) 构建镜像。确保上面的配置和目录已就绪，再执行：

```sh
git clone https://github.com/lottshin/nav-atlas.git /opt/nav-website/app
cd /opt/nav-website/app
docker compose up -d --build
docker compose ps
docker compose logs --tail=50
```

## 接入域名并验收

为正式域名启用 HTTPS。若反向代理运行在宿主机上，将请求转发到 `http://127.0.0.1:3000`。若代理也在容器内，使用同一 Docker 网络中的应用服务名和容器端口，例如镜像版 Compose 使用 `http://nav-atlas:3000`，源码版使用 `http://nav-website:3000`。

代理应保留原始主机名和协议。启用访客地域统计时，还需用可信的访客地址覆盖 `X-Real-IP`。若无法保证该地址可信，请保留 `NAV_TRUST_PROXY=false`。

以下以宿主机上的 Nginx 直接接收 HTTPS 请求为例：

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

1. 访问 `/`，切换语言，确认浏览器标题分别是「众所周知」和「As we all know」。
2. 登录 `/admin`，新建分类和站点，重启容器后确认记录仍在。若丢失，先检查数据卷路径与权限。
3. 检查 `/robots.txt`、`/sitemap.xml` 中的域名，以及后台「搜索与曝光」里的分享预览。修改环境变量后需重新创建容器。
4. 如需定时检查，进入「链接巡检」手动开启。默认关闭；开启后由 Node 进程每 5 分钟处理最多 8 个到期站点，无需配置 cron 或 `JOB_RUNNER_SECRET`。

## 升级与回滚

1. 记录当前镜像标签或 Git 提交号，暂停写入并备份完整的 `shared/data/` 和 `shared/env/production.env`。数据库模式还要备份 PostgreSQL，并按下文检查表结构。
2. 对照[配置要求](#准备数据和配置)检查现有密码和密钥，只修改不合规的值。不使用内部接口时清空旧的 `JOB_RUNNER_SECRET` 占位值。**不要用模板或演示数据覆盖原配置和数据目录。**
3. **镜像部署**：拉取目标镜像，沿用原挂载和更新后的配置，重新创建容器。**源码部署**：在 `app/` 运行 `git pull --ff-only`，再运行 `docker compose up -d --build`。
4. 重新验收登录、站点、专题和站点地图。需要回滚时，先停止新容器，切回原镜像或提交；若需恢复数据，把数据库和文件恢复到同一备份时间点再启动。

可选模型配置单独加密保存在 `data/description-model.enc`，不进入后台 JSON 导出。轮换 `AUTH_SECRET` 后需重新配置。

**两种存储模式都要备份 `data/`。** 文件模式的站点、分类和设置在 `navigation-store.json`；专题与草稿、巡检开关、人工核对记录分别在 `guides.json`、`link-patrol.json`、`link-verifications.json`。图标偏好与缓存也保存在该目录。后台导出不能替代整目录备份。多个进程不要同时写入同一份数据。

「回收站与备份」使用同一可写挂载卷，分别保存在 `data/recovery/file/` 或 `data/recovery/database/`。Node 进程启动时及此后每小时检查一次，距离上次每日备份满 24 小时则创建新备份。保留 14 份每日备份、10 份导入前备份，手动备份需主动删除，回收记录 30 天过期。请另存异机副本；本机快照不能替代数据库备份或防止服务器丢失。

### 可选 · PostgreSQL

使用外部 PostgreSQL 时，Compose 不会帮你创建数据库。以下命令在**已运行 `npm ci` 的源码目录**中执行，确保当前环境的 `DATABASE_URL` 指向目标数据库。生产运行镜像不包含完整开发工具链。

- 新的空库：运行 `npm run db:push` 初始化表结构。
- 已使用旧版表结构：备份后，在切换应用前执行[增量脚本](prisma/upgrade-link-presentation.sql)，为站点增加可空的 `titleEn`、`descriptionEn`、`coverUrl` 和 `illustration` 四个字段。

```sh
npx prisma db execute --schema prisma/schema.prisma --file prisma/upgrade-link-presentation.sql
```

文件模式跳过以上命令。修改 `NAV_STORAGE_MODE` 不会自动迁移原有站点或分类；专题通过站点 ID 关联，迁移时需保留这些 ID。

### 专题分享图片

将 `NAV_PUBLIC_URL` 设为公开的 HTTPS 站点地址。已发布专题 `/guides/<slug>` 的横图在 `/guides/<slug>/print`，加 `?format=poster` 为竖版。请允许分享平台无需登录访问正文和图片。Docker 镜像安装中英文字体，裸机 Linux 请安装 Noto Sans CJK 和 Liberation Sans（Debian 包名：`fonts-noto-cjk fonts-liberation`）。

### 访客地域（可选）

打开「访问统计 → 访客画像 → 地域分布 → 地域统计设置」。检测会分别显示代理信任开关和本次请求是否携带公网地址，无法判断公网是否能绕过代理。仅在可信反代覆盖 `X-Real-IP` 且外部不能直连应用时启用 `NAV_TRUST_PROXY=true`，修改环境变量后重启应用或重建容器，再通过公网域名访问后台并点击「重新检测」。如果使用 CDN，先确保反代能正确识别访客地址。

- **一键安装（推荐）**：在地域统计设置中选择「一键安装免费地域库」。服务器直接下载 [DB-IP City Lite](https://db-ip.com/db/download/ip-to-city-lite)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)），无需账户或密钥。允许服务器通过 HTTPS 访问 `download.db-ip.com`，预留至少 160 MiB 临时空间及运行时内存。下载在后台继续，验证后立即生效。每天检查是否有新月份的版本；当月文件尚未发布时尝试上个月。后台展示该数据的页面保留来源链接。
- **手动安装**：在「高级设置」中上传 DB-IP City Lite 的 `.mmdb.gz`，或 GeoLite2 City、GeoIP2 City 的 `.mmdb` 或 MaxMind 原始 `.tar.gz`。后台分片上传，文件及解压后的数据库各不超过 160 MiB。校验后替换，立即生效。也可在数据卷放置 `/app/data/geoip/City.mmdb` 并重启应用。
- **MaxMind 自动更新（可选）**：填写 MaxMind Account ID 和 License Key，验证并下载成功后才会保存授权。授权以 `AUTH_SECRET` 派生的密钥加密，位于 `data/geoip/maxmind.enc`。每 24 小时检查一次（半小时轮询），有新版时更新 GeoLite2 City。服务器需允许通过 HTTPS 访问 MaxMind 下载服务及其签名存储地址。付费 GeoIP2 City 请手动更新。停用会删除授权并保留本地库。
- **验证**：安装后自动检查地域库。可在「高级设置」中手动测试其他地址。没有可信的公网地址时，默认使用示例地址。未信任代理、无库或地址无效时，真实访问仍计为未知。应用在本地解析，不向 MaxMind 发送访客 IP。统计不保存原始 IP 或完整 UA，反代日志独立管理。
