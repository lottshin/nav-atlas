<h1 align="center"><img src="app/icon.svg" width="32" height="32" alt="" />&nbsp; Nav Atlas</h1>

<p align="center">一个可以自己部署的中英文导航站。<br/>收好常用的网站，写下推荐的理由，编成专题分享给别人。</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
  &nbsp; / &nbsp;
  <a href="#快速开始">快速开始</a> · <a href="docs/studio.md">工作台指南</a> · <a href="DEPLOY.md">部署指南</a>
</p>

![Nav Atlas 桌面端和手机端：浅色模式的游戏封面专题与深色模式的电影站点推荐](docs/images/directory-zh.webp)

忘了上次记电影的那个网站叫什么？按 <kbd>/</kbd> 搜 **观影记录**，用方向键选中结果，按 <kbd>Enter</kbd> 打开。

## 纸飞机特送

点一下纸飞机上的小猫，拆开「今日特送」。喜欢就点票面上的书签，还想逛逛就「再拆一份」。偶尔会收到星光礼盒，过节还有特别装扮。

在电脑首页停留一会儿，小猫可能会飞到某个网站旁边。这时点它，拆到的就是那家网站。「我的收藏」在礼物窗口里，书签只在当前浏览器保存站点编号。

<p align="center">
  <img src="docs/images/air-mail-zh.gif" width="800" alt="小猫乘纸飞机送来礼盒，拆开后彩纸飞散，露出 Letterboxd 推荐票。" />
</p>

## 把收藏夹编成专题

**绿色海报**直接打开推荐的网站，**蓝色海报**带你读一篇专题。比如《独立游戏封面，缩成小图还认得出吗？》，就把四个网站串在一起，讲清楚做封面的哪一步能用上它们。

![Nav Atlas 工作台：粘贴网址、撰写专题，预览首页的精选内容](docs/images/studio-zh.webp)

- **收录网站。** 粘贴网址或批量导入浏览器书签，核对自动填写的标题、简介和分类。可自动匹配或手选插画，也可以在「网站设置」接入大模型，生成中英文简介并推荐已有分类。
- **发布专题。** 排好站点顺序，写下推荐理由，预览中英文效果。发布后可以继续改草稿，访客仍然看到上一版。
- **日常维护。** 巡检会区分页面不存在和网络超时。遇到疑似失效的链接，可以手动记录不同网络的访问结果再判断。后台还能检查站点地图，在浏览器本地查看 Search Console 的 CSV 报表。

## 快速开始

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

1. 创建一个分类，回到「工作台」粘贴网址，点「新增站点」。
2. 选好分类，核对「自动填写」的内容，勾选「首页精选」。保存后刷新首页，就能看到第一张海报。
3. 在「专题策展 → 新建专题」里选取已收录的网站。发布第一篇专题后，首页会出现「专题」入口。

## 部署

按[部署指南](DEPLOY.md)用 Docker Compose 或 1Panel 运行一个实例。推送到 `main` 后，[镜像工作流](.github/workflows/publish-image.yml)会发布 `ghcr.io/lottshin/nav-atlas:latest` 和对应的提交标签。

**请为容器的 `/app/data` 挂载持久化目录。** 即使使用 PostgreSQL，专题、巡检设置和人工核对记录也保存在这里。已有站点更新前请先看[升级与回滚](DEPLOY.md#升级与回滚)。

## 参与开发

Next.js App Router · React · TypeScript · NextAuth · Prisma

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

[品牌规范（英文）](BRAND_GUIDE.md) · [界面规范（英文）](design-system/MASTER.md) · [工作台指南](docs/studio.md) · [部署指南](DEPLOY.md)
