<h1 align="center"><img src="app/icon.svg" width="32" height="32" alt="" />&nbsp; Nav Atlas</h1>

<p align="center"><strong>众所周知导航，收藏鲜为人知的好网站。</strong><br/>一个可以自己部署的中英文导航站。把收藏夹里的好网站，编成别人用得上的专题。</p>

<p align="center">
  <a href="https://nav.lshinve.top/"><strong>打开众所周知导航 ↗</strong></a> ·
  <a href="https://github.com/lottshin/nav-atlas/releases/latest">下载正式版</a>　·　
  <a href="DEPLOY.md#docker-快速安装">Docker 安装</a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
  &nbsp; / &nbsp;
  <a href="#快速开始">快速开始</a> · <a href="docs/studio.md">工作台指南</a> · <a href="DEPLOY.md">部署指南</a>
</p>

![Nav Atlas 桌面端和手机端：浅色模式的游戏封面专题与深色模式的专题列表](docs/images/directory-zh.webp)

想给海报找一组配色，想不起网站名？按 <kbd>/</kbd> 输入 **设计 配色**。两个词可以分别出现在分类和简介里。用方向键选中结果，按 <kbd>Enter</kbd> 打开。手机上横滑就能翻页。

## 纸飞机特送

点一下小猫，或拉动纸飞机后松手，拆开「今日特送」。喜欢就点票面上的书签，还想逛逛就「再拆一份」。偶尔会收到星光礼盒，过节还有特别装扮。

在电脑首页停留一会儿，小猫可能会飞到某个网站旁边。这时点它，拆到的就是那家网站。「我的收藏」在礼物窗口里，书签只在当前浏览器保存站点编号。

<p align="center">
  <img src="docs/images/air-mail-zh.gif" width="800" alt="小猫乘纸飞机送来礼盒，拆开后彩纸飞散，露出 Pexels 推荐票。" />
</p>

## 把收藏夹编成专题

**绿色海报**直接打开推荐的网站，**小猫插画封面**带你读一篇专题。封面随标题自动匹配，也可以从 12 张插画和 4 种底色里自己搭配。比如《独立游戏封面，缩成小图还认得出吗？》，就把四个网站串在一起，讲清楚做封面的哪一步能用上它们。

![Nav Atlas 工作台：批量收录入口、专题策展和首页精选](docs/images/studio-zh.webp)

<details>
<summary>看看纸飞机小猫的 12 张专题封面</summary>

![纸飞机上的小猫玩游戏、拍电影、读书和画画等 12 幅插画](docs/images/guide-covers.webp)

</details>

1. **收录。** 一次粘贴最多 20 个网址，或导入浏览器书签。预览时可以改分类、改文案、从 168 幅插画里挑封面。确认后只保存勾选的站点。
2. **策展。** 选一个具体问题，排好站点顺序，写下每一步的推荐理由。可选接入 AI，起草中英文文案；修改草稿不会改变已发布版本。
3. **分享。** 读者可以复制当前语言的专题链接，保存带二维码的竖版海报，或下载聊天和社交平台预览用的横版卡片。

## 从搜索缺口找选题

比如，访客搜「音效」却没找到结果。打开「访问统计」，就能看到这是全站都没搜到，还是只在某个分类里没搜到。点进「选题工作台」，可以先查站点库、补收录，再用已有站点起草专题。AI 选材和文案都要经过你确认才会保存。

<details>
<summary>查看近 7 天的访问趋势与点击来源（演示数据）</summary>

![深色模式的访问统计：每日趋势、热门站点和点击来源](docs/images/traffic-zh.webp)

</details>

| 日常维护 | 工作台能做什么 |
| --- | --- |
| 整理目录 | 跨页拖动排序，批量移动分类或更改精选状态，保存后可撤销。 |
| 复查链接 | 区分页面不存在、访问受限、网络超时和图标缺失。可手动对比两条网络的结果，不自动下架。 |
| 找回误删 | 站点和空分类保留 30 天。每日和导入前自动备份，恢复前先预览冲突。 |

## 从空站到第一张海报

第一次打开工作台，给分类起名，粘贴一个喜欢的网址，核对内容后保存。首站默认加入首页精选，也可以取消。已有书签可以直接导入。

![新手引导：创建设计灵感分类、收录网站、预览首页](docs/images/start-zh.gif)

## 访客从哪来，哪些页面值得改？

- **访问统计**：分别查看页面浏览、访问次数和独立访客。切换到「访客画像」看回访比例、活跃时段和设备。地域统计可选，支持免注册安装 DB-IP Lite。
- **搜索与曝光**：导入 Search Console 效果报表，找出有展示但少人点击的页面。再导入未收录示例，核对当前站点地图，从结果直接进入对应的分类或专题编辑器。CSV 只在当前标签页读取。

[查看统计口径及报表用法 →](docs/studio.md)

## 快速开始

**部署到服务器** · 准备 Linux amd64、Docker Compose v2、OpenSSL 和 tar。下载[安装包](https://github.com/lottshin/nav-atlas/releases/latest)中的 `*-install.tar.gz`，或直接克隆仓库。进入 `deploy/` 目录，将示例地址换成你的域名：

```sh
sh atlas.sh install https://nav.example.com
```

默认拉取通过测试的 `latest`。要固定版本，在域名后加 `ghcr.io/lottshin/nav-atlas:1.4.1`。将 HTTPS 反向代理到 `127.0.0.1:3000`，在 `/admin` 用 `admin` 和 `production.env` 中生成的密码登录。后续运行 `sh atlas.sh update` 更新，或用 `sh atlas.sh rollback` 切回上一版。[离线安装与其他部署方式 →](DEPLOY.md)

### 本地开发

准备 Node.js 22（22.12 或更高的小版本）和 npm。默认用文件保存数据，无需安装数据库。

```sh
git clone https://github.com/lottshin/nav-atlas.git
cd nav-atlas
cp .env.example .env.local
npm ci
```

使用 PowerShell 时，把复制命令换成 `Copy-Item .env.example .env.local`。

启动前打开从[配置模板](.env.example)复制的 `.env.local`，填写 `ADMIN_USERNAME`，为 `ADMIN_PASSWORD` 设置至少 12 个字符的独立密码。用 `openssl rand -hex 32` 生成 `AUTH_SECRET`。保留 `NAV_STORAGE_MODE=file`，不用内部任务接口时将 `JOB_RUNNER_SECRET` 留空，定时巡检仍然可用。

```sh
npm run dev
```

打开[本地首页](http://localhost:3000)，在 [`/admin`](http://localhost:3000/admin) 登录。**新安装的目录是空的**，截图里的站点和专题仅作演示。

1. 在「工作台」创建分类，粘贴网址。
2. 核对分类、简介和插画，保留「首页精选」。保存后点「查看首页」，检查第一张海报。
3. 在「专题策展 → 新建专题」里选取已收录的网站。发布第一篇专题后，首页会出现「专题」入口。

## 部署

将 `NAV_PUBLIC_URL` 设为站点的公开 HTTPS 地址，确保专题二维码和链接预览指向正确的域名。可以[使用预构建镜像或从源码构建](DEPLOY.md#启动应用)，只运行一个实例。推送到 `main` 后，[镜像工作流](.github/workflows/publish-image.yml)会发布 `ghcr.io/lottshin/nav-atlas:latest` 和对应的提交标签。

**请为容器的 `/app/data` 挂载持久化目录。** 即使使用 PostgreSQL，专题、巡检设置、访问统计和恢复快照也需要这个目录。已有站点更新前请先看[升级与回滚](DEPLOY.md#升级与回滚)。

## 参与开发

Next.js App Router · React · TypeScript · NextAuth · Prisma

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

[品牌规范（英文）](BRAND_GUIDE.md) · [界面规范（英文）](design-system/MASTER.md) · [工作台指南](docs/studio.md) · [部署指南](DEPLOY.md)
