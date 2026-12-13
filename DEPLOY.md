# Nav Atlas 部署指南

[English](DEPLOY.en.md) · **简体中文** &nbsp; / &nbsp; [项目首页](README.zh-CN.md) · [编辑与巡检](docs/studio.md) · [升级与回滚](#升级与回滚)

一台服务器、一个常驻的 Node 进程，就能运行前台、后台和可选的定时巡检。默认用文件存储，无需安装数据库。**先准备持久化目录和配置，再选一种启动方式。** 已在运行的站点请直接看[升级与回滚](#升级与回滚)。

## 准备数据和配置

以下示例沿用 [Compose 文件](docker-compose.yml) 的相对路径。已有安装可以继续使用原来的目录，关键是容器更新后仍挂载同一份数据。

```text
/opt/nav-website/
├── app/                     # 仅从源码构建时需要
└── shared/
    ├── data/                # 挂载到 /app/data，可读写
    └── env/production.env    # 容器运行时加载，保留在仓库外
```

首次安装时，在部署账户可写的目录下创建以下结构（示例使用 `/opt/nav-website`）。镜像以非 root 的 `node` 用户运行，通常对应 Linux 主机上的 UID/GID 1000。

```sh
mkdir -p /opt/nav-website/shared/data /opt/nav-website/shared/env
sudo chown 1000:1000 /opt/nav-website/shared/data
```

从 [生产配置模板](.env.production.example) 新建 `production.env`，替换所有示例值。用 1Panel 时也可直接在容器环境变量中填写。

| 配置 | 用途 |
| --- | --- |
| `NAV_STORAGE_MODE` | 默认填 `file`。使用 PostgreSQL 时改为 `database`，再配置 `DATABASE_URL`。 |
| `ADMIN_USERNAME`、`ADMIN_PASSWORD` | 登录 `/admin` 的账户和密码。 |
| `AUTH_SECRET` | 会话密钥。可用 `openssl rand -hex 32` 生成，升级时保留原值。 |
| `NEXTAUTH_URL` | 填正式对外地址，例如 `https://nav.example.com`。 |
| `NAV_PUBLIC_URL` | 可选。规范网址、分享图和站点地图优先使用它，未填写时使用 `NEXTAUTH_URL`。 |
| `JOB_RUNNER_SECRET` | 供内部任务和图标缓存清理接口验证，单独生成，不与会话密钥共用。 |

全新安装时，文件模式会在第一次读取目录时创建空的 `navigation-store.json`。要迁移已有内容，请先停掉旧进程，复制**整个** `data/`，并确认容器用户能读写所有文件。

## 启动应用

### 方式一 · 1Panel 或 GHCR 镜像

在 1Panel 的容器或编排页面配置以下参数。先确认所需镜像已发布；私有镜像需先登录有读取权限的 GHCR 账户。

| 项目 | 值 |
| --- | --- |
| 镜像 | `ghcr.io/lottshin/nav-atlas:latest`，生产环境建议固定发布版本或提交标签 |
| 端口 | 宿主机 `127.0.0.1:3000` → 容器 `3000` |
| 数据卷 | `/opt/nav-website/shared/data:/app/data` |
| 环境 | 加载上一步的 `production.env` 或注入相同变量 |
| 重启策略 | `unless-stopped`，单实例 |

[镜像工作流](.github/workflows/publish-image.yml) 在 `main` 推送后发布 `latest` 和 `sha-<短提交号>`；推送语义版本标签（如 `v1.2.3`）则发布 `1.2.3`、`1.2` 和 `1`。**GitHub 发布镜像不会自动替换服务器上的容器。**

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

在宿主机的 1Panel 或 Nginx 中为正式域名启用 HTTPS，反向代理到 `http://127.0.0.1:3000`。若代理也在容器内，使用同一 Docker 网络中的应用服务名和容器端口，例：`http://nav-website:3000`，不要指向代理容器自己的回环地址。

宿主机 Nginx 的 HTTPS 站点可使用以下片段：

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
4. 如需定时检查，进入「链接巡检」手动开启。默认关闭；开启后由 Node 进程每 5 分钟处理最多 8 个到期站点。无需另外配 cron。

## 升级与回滚

1. 记录当前镜像标签或 Git 提交号，暂停写入并备份完整的 `shared/data/` 和 `shared/env/production.env`。数据库模式还要备份 PostgreSQL，并按下文检查表结构。
2. **镜像部署**：拉取目标镜像，沿用原挂载和配置，重新创建容器。**源码部署**：在 `app/` 运行 `git pull --ff-only`，再运行 `docker compose up -d --build`。
3. 重新验收登录、站点、专题和站点地图。需要回滚时，先停止新容器，切回原镜像或提交；若需恢复数据，把数据库和文件恢复到同一备份时间点再启动。

**两种存储模式都要备份 `data/`。** 文件模式的站点、分类和设置在 `navigation-store.json`；专题与草稿、巡检开关、人工核对记录分别在 `guides.json`、`link-patrol.json`、`link-verifications.json`。图标偏好与缓存也保存在该目录。后台导出不能替代整目录备份。多个进程不要同时写入同一份数据。

### 可选 · PostgreSQL

使用外部 PostgreSQL 时，Compose 不会帮你创建数据库。以下命令在**已运行 `npm ci` 的源码目录**中执行，确保当前环境的 `DATABASE_URL` 指向目标数据库。生产运行镜像不包含完整开发工具链。

- 新的空库：运行 `npm run db:push` 初始化表结构。
- 已使用旧版表结构：备份后，在切换应用前执行[增量脚本](prisma/upgrade-link-presentation.sql)，为站点增加可空的 `titleEn`、`descriptionEn` 和 `coverUrl` 三个字段。

```sh
npx prisma db execute --schema prisma/schema.prisma --file prisma/upgrade-link-presentation.sql
```

文件模式跳过以上命令。修改 `NAV_STORAGE_MODE` 不会自动迁移原有站点或分类；专题通过站点 ID 关联，迁移时需保留这些 ID。
