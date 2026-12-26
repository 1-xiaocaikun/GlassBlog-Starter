# GlassBlog-Starter

[在线体验星汐邮局](https://glassblog-test.vercel.app/) · [使用模板](https://github.com/1-xiaocaikun/GlassBlog-Starter/generate) · [English](README_en.md)

[![星汐邮局 · 鲸落星海](XHBlogs/public/images/island.webp)](https://glassblog-test.vercel.app/)

## 01 · 来源与许可

本项目基于 [heiehiehi / XinghuisamaBlogs](https://github.com/heiehiehi/XinghuisamaBlogs) 0.4.5 及其贡献者的工作定制，供个人学习、分享和非商业建站使用。公开版整合了单仓库发布、内容同步、图片校验、宠物动作、选刊和独立更新器，重写了初始配置、示例内容和教程。与上游版本独立维护。

**博客主体采用 [CC BY-NC 4.0](LICENSE)。** 分享或改编时请保留来源、署名和许可链接，说明你做了哪些修改。仅限非商业使用。请保留各项素材的独立声明。详见[公开署名页](XHBlogs/public/NOTICE.txt)及[中文许可摘要](https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans)。

| 来源 | 适用范围 |
| --- | --- |
| [PC2005-cloud / dsh-pet](https://github.com/PC2005-cloud/dsh-pet) 及贡献者 | dsh-pet 代码为 MIT。大肥鱼原型来自 @上善无形，设计来自 @ZipZipPipe，属于社区二创。形象、动画、转码与衍生图按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans) 署名、非商业、相同方式共享。含该形象的示例截图也按此许可分享。 |
| [Kai0809v 的 PR #30](https://github.com/heiehiehi/XinghuisamaBlogs/pull/30) | 引入待机与点击动画。新增动作、截帧、重命名、格式转换记录见[素材清单](XHBlogs/public/pets/xhblogs-big-fish/ATTRIBUTION.txt)。 |
| [Lumid0uce 的 PR #32](https://github.com/heiehiehi/XinghuisamaBlogs/pull/32) | Markdown 内容净化相关贡献。 |
| [Bootstrap Icons](XHBlogs/public/icons-license.txt) | 图标保留原作者的 MIT 声明。其余依赖遵循各自许可证。 |

模板附带虚构人物和故事、海边插画与猫咪图。月夜飞鹤图来自 XinghuisamaBlogs，灯笼壁纸来自不赶时间站。详细出处见[素材说明](XHBlogs/public/NOTICE.txt)。默认沿用原项目的 3 个网易云曲目 ID。外部音乐的权利归相应权利人所有。发布者自行确认新增文章、图片、音频的授权。站主原创内容不会因使用模板而自动采用模板许可。

[English quick start](README_en.md) · [从模板创建博客](https://github.com/1-xiaocaikun/GlassBlog-Starter/generate) · [稳定版](https://github.com/1-xiaocaikun/GlassBlog-Starter/releases/latest)

## 02 · 先看看效果

示例站「星汐邮局」里有一位周末值班的插画师、一只猫和一封找不到地址的信。首次部署就能看到 2 篇文章、2 篇杂谈、3 条说说、2 本相册、3 个项目和一张可复制的本站名片。评论、AI 聊天、选刊、外部图床按需启用。

[读一封信](https://glassblog-test.vercel.app/posts/hello) · [翻看相册](https://glassblog-test.vercel.app/photowall) · [逛逛友链](https://glassblog-test.vercel.app/friends)

插画随项目保存在站内。模板默认不添加外部友链。演示站的友链由站主自行添加，你也可以在本地控制台的「友链」页面添加朋友的网站。

**只想先上线？完成第 03 和 04 节即可。** 在 GitHub 网页就能编辑文章。第 05 节起介绍本地管理方式。[购买域名](#domain)是可选步骤。

## 03 · 从零部署到 Vercel

准备一个 [GitHub 账号](https://github.com/signup) 和一个 [Vercel 账号](https://vercel.com/signup)，建议用同一个 GitHub 身份登录。首次部署无需安装 Python、配置图床或提供任何 API 密钥。

### 第一步　创建自己的仓库

1. 打开 [GlassBlog-Starter](https://github.com/1-xiaocaikun/GlassBlog-Starter)，点击 **Use this template → Create a new repository**。
2. Owner 选你的个人账号，Repository name 例如 `my-blog`。建议先选 **Private**，以减少源码和历史记录的暴露。网站上线后页面和公开资源依然可访问。
3. 点击 **Create repository**。确认页面顶部已变成你自己的账号和仓库名。根目录应同时有 `XHBlogs/`、`my-blog-manager/`、`update.py`。
4. 如果使用 Vercel Hobby，请注意[私有仓库和提交者的限制](https://vercel.com/docs/git)。建议使用本人名下的仓库并让提交邮箱关联 GitHub 账号。组织的私有仓库有额外限制。

### 第二步　部署前台

打开 [Vercel 新建项目](https://vercel.com/new)。在 **Import Git Repository** 下找到刚创建的仓库并点 **Import**。找不到时，可在 GitHub App 的访问设置中仅授权新仓库。

| 项目设置 | 应填内容 |
| --- | --- |
| Project Name | 任意可用名称，例如 `my-blog` |
| Root Directory | 选择 **`XHBlogs`**。检测到多个应用时只导入该目录，保留管理端在本机 |
| Framework Preset | Next.js |
| Install Command | 默认即可。使用 npm 时可设为 `npm ci` |
| Build Command | `npm run build`，会先检查图片，再构建 Next.js |
| Output Directory | 保持 Next.js 默认值 |
| Environment Variables | 首次部署留空 |

点击 **Deploy**。状态变为 **Ready** 后点 **Visit** 打开平台分配的 `.vercel.app` 地址。首页应出现「星汐邮局」。打开文章、相册和说说，检查图片可见。控制台只在本机运行，保留服务端 API 需要 Next.js 运行环境。

参考 [GitHub 模板创建说明](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template) 和 [Vercel 多目录项目说明](https://vercel.com/docs/monorepos)。

### 第三步　确认提交能自动上线

在自己的 GitHub 仓库打开 `XHBlogs/posts/hello.md`，点击铅笔，把 `title` 改为自己的标题。保留两行 `---`，点 **Commit changes** 提交到生产分支，通常为 `main`。在 Vercel 的 **Deployments** 打开这次提交，等状态就绪后刷新首页。看到新标题即验证了发布流程。

## 04 · 换成你的博客

集中编辑 [XHBlogs/siteConfig.ts](XHBlogs/siteConfig.ts)，每次先改少量内容再预览。保持 TypeScript 中的引号、逗号和数组格式。这里的配置会出现在网站或客户端，**禁止写入密钥、密码和私人联系信息**。

| 想修改的内容 | 文件或字段 |
| --- | --- |
| 标题、作者、简介和签名 | `title`、`authorName`、`bio`、`signature` |
| 导航栏三段文字 | `navTitle`、`navSuffix`、`navAfter` |
| 头像、图标、背景和封面 | `avatarUrl`、`faviconUrl`、`bgImages`、`defaultPostCover`、`photoWallImage` |
| 建站时间、弹幕、页脚 | `buildDate`、`danmakuList`、`footerBadges`。备案字段默认空白，仅填写属于本站的信息 |
| 关于页与友链申请模板 | `XHBlogs/app/about/about.md`、`friendLinkApplyFormat` |
| 联系方式、项目、友链、相册 | `XHBlogs/data/` 中的 `contacts.json`、`projects.ts`、`friends.ts`、`albums.ts` |

图片放在 `XHBlogs/public/images/`。例如 `avatar.png` 对应 `/images/avatar.png`。建议上传前移除位置、拍摄时间等元数据，避免上传证件、聊天记录或带账号的截图。

**换掉示例内容**

先备份改过的作品。使用控制台时先完成本机同步，再选择一个地方编辑。

- 文章在 `posts/hello.md`、`posts/palette.md`，杂谈在 `chatters/window.md`、`chatters/moon.md`，说说在 `moments/coast.md`、`moments/goldfish.md`、`moments/whale.md`。只删仍是示例的文件，更新关于页的链接。
- 保留 `data/friends.ts`、`data/albums.ts` 和 `data/projects.ts` 的类型与导出语句，把不需要的示例数组改成 `[]`。相册变更记录在 `data/photoActivity.json`。删除对应记录后同步修改 `counts.photos`。
- 修改 `data/contacts.json` 中的模板链接和占位邮箱，或把 `items` 清空。友链名片里的 `{origin}` 在前台自动变成当前网站地址。备案字段默认留空。
- 先换头像、封面、壁纸和文章引用，再清理未使用的图片。检查首页、时间线、`/api/mobile/index` 和手机视图。

## 05 · 本地预览与控制台

### 只预览网站

安装 [Git](https://git-scm.com/downloads) 和 [Node.js](https://nodejs.org/)（建议 22 或 24 LTS）。将下面的地址替换为**你自己的仓库地址**。在终端执行以下命令。

```sh
git clone https://github.com/YOUR-NAME/my-blog.git
cd my-blog/XHBlogs
npm ci
npm run dev
```

打开终端提示的本机地址，通常为 `http://localhost:3000`。按 Ctrl+C 结束。部署前可以运行 `npm run build`，成功后用 `npm start` 检查生产版。

### 使用图形控制台

1. 另装 [Python 3.10 或更新版本](https://www.python.org/downloads/)。推荐 Windows，确认终端能执行 `python --version`、`git --version`、`node --version` 和 `npm --version`。
2. 在仓库根目录运行 `python my-blog-manager/run_me.py`。Windows 也可双击 `my-blog-manager/Start.bat`。首次启动会安装依赖，并从同级站点初始化本机编辑副本。建议在 Python 虚拟环境中启动。
3. 打开 **设置 → 个人名片设置**，修改昵称后暂存。在右上角 📥 中点击 **更新本地**，再点 **同步 Blog**，将修改同步到本机 `XHBlogs/`。这一步不会推送 GitHub。
4. 打开 **项目仓库设置**，检查识别到的 `origin` 和当前分支，确认它们指向自己的站点。先通过 Git 完成 HTTPS 或 SSH 登录，确认提交身份已配置。只有明确确认目标后，控制台才能推送。
5. 点击 **仅同步源码** 发布站点设置和程序修改。内容另用 **发布内容**。等待 Vercel 完成部署。

![控制台个人名片与导航设置（旧版示例数据）](docs/console.png)

![尚未连接时的仓库设置，确认目标后才可推送](docs/repo.png)

控制台只绑定本机回环地址。请勿将管理目录部署到公网、映射端口或上传 `manager_data/`、`backend_config.json`、`deploy_config.json`、环境文件与备份。ZIP 副本可本地使用。远端发布需要克隆仓库，勿在 `XHBlogs/` 再执行 `git init`。

## 06 · 写作、发布与多端同步

文章存于 `XHBlogs/posts/`，杂谈存于 `XHBlogs/chatters/`，说说存于 `XHBlogs/moments/`。建议用短英文文件名，例如 `first-note.md`。下面是一篇能直接修改的文章。

```markdown
---
title: "第一篇笔记"
date: "2026-01-05 10:30:00"
description: "这篇文章记录建站过程。"
tags: ["日记", "建站"]
cover: "/images/island.webp"
---

## 今天做了什么

我把第一篇文章发布到自己的博客。

![海岸](/images/tide.webp)
```

- **网页写作**。在自己的 GitHub 仓库创建文件并提交，等待部署。文章链接为 `/posts/first-note`。杂谈可以额外写 `mood`，说说可参考 `moments/coast.md` 的 `images` 和 `location`。
- **本机写作**。控制台内先存草稿或更新本地内容。在 📥 中同步 Blog 后，进入项目仓库设置，选择 **发布内容**。涉及删除时核对文件清单再确认。
- **手机与电脑交替编辑**。手机可在 GitHub 网页编辑同一仓库下的 `XHBlogs/` 内容。在电脑点击 **合并远端内容**，对冲突逐项选择电脑稿、网站目录或 GitHub 版本。不确定时先取消并备份。第三方客户端必须支持 `XHBlogs/` 路径前缀。
- **隐私**。请把草稿留在控制台草稿箱。Markdown 中的 `draft: true` 等标记会隐藏页面，但手工提交的文件仍在 Git 历史中。撤回已发布作品不会消除旧提交或已上传的图片。

控制台用临时 Git 索引只推送选定文件，不改动你的暂存区和本地分支指针。控制台发布后，本地分支可能落后于远端。改用命令行前先备份，用 `git fetch origin`、`git status` 和 `git diff origin/main` 检查差异。如不熟悉 Git，另克隆一份最新站点操作。避免强制推送。

## 07 · 图片与图床

首次建站直接使用本地图片。`data/picbed.json` 中的 `vercel` 表示站内副本。构建时会扫描公开引用并生成图片清单。请使用 PNG、JPG、WebP 等受支持的位图，单张不超过 20 MiB。

想启用第三方托管时，在本机环境设置下表中的变量，重启控制台。打开 **图库配置管理**，测试连接，再同步、检查失败列表并调整优先顺序。切换后先发布源码更新配置，再发内容。

| 功能 | 变量与用途 |
| --- | --- |
| Imgli | `IMGLI_TOKEN`，使用最小上传权限 |
| Lsky Pro | `LSKY_URL` 为 HTTPS 根地址，`LSKY_TOKEN` 为上传令牌 |
| 线上清单核对 | `BLOG_PUBLIC_URL` 为本站 HTTPS 根地址。留空时本机使用 Git 快照，云构建跳过旧站清单 |
| Vercel 生产环境补图 | 仅在需要时设置上传变量和 `BLOG_UPLOAD_REPO`（精确的 `账号/仓库名`）。`BLOG_UPLOAD_BRANCH` 默认 `main`。预览构建不自动上传 |

在 Vercel 的项目环境变量中按环境设置，修改后重新部署。密钥只进入本机或服务端环境，勿使用 `NEXT_PUBLIC_` 前缀。启用外部图床会向第三方发送图片，先确认可公开及服务条款。

## 08 · 可选服务

**评论和留言板**。按 [Giscus 配置页](https://giscus.app/zh-CN) 创建独立的公开 Discussions 仓库、启用 Discussions 并安装 Giscus。选择讨论分类，把生成的 `repo`、`repoId`、`category`、`categoryId` 填入评论系统配置或 `siteConfig.ts` 的 `giscusConfig`。部署后在 HTTPS 地址测试，四项留空则隐藏相关入口。网站源码仓库可保持私有。

**音乐**。默认 IDs 为 `1809646618`、`3361076230`、`1859390262`，来源为 [XinghuisamaBlogs 站点配置](https://github.com/heiehiehi/XinghuisamaBlogs/blob/a5d98c880af25e124d6b4c3130b2193efa90d923/XHBlogs/siteConfig.ts)。在音乐播放设置或 `cloudMusicIds` 中更换曲目 ID。音乐服务可能因网络、区域或曲目权限不可用。清空数组可取消默认歌单，模板不附带音频。

**大肥鱼与猫咪**。打开 **宠物展示**，选择宠物、大小、动作、待办和碎碎念，点击 **保存到本地博客**。配置直接写入 `XHBlogs/data/petSelection.json`，发布源码后生效。访客待办保存在各自浏览器中。

**AI 聊天**。在 Vercel 生产环境配置 `DEEPSEEK_API_KEY` 后重新部署。未配置时隐藏聊天入口，宠物基础互动仍可用。本地预览可用 `XHBlogs/.env.local`。提示词属于公开配置，请勿填入私人信息。启用前评估访客消息传输与 API 费用，按需设置用量限制。

**每日选刊**。默认关闭。打开控制台的每日选刊，选择栏目、检查内容并保存。启用外部接稿时，将连接文件留在本机，审阅内容再发布。选刊随源码和配置同步。

<a id="domain"></a>
## 09 · 可选：购买和绑定自己的域名

使用 Vercel 默认地址即可长期访问。若需要 `example.com` 这样的自有域名，再进行以下操作。

1. 在域名注册商处查询名称，比较首年与续费价格、隐私保护和 DNS 管理功能。购买后完成注册商要求的验证，并设置续费提醒。
2. 在 Vercel 对应项目的 **Settings → Domains** 添加域名。可同时添加根域名和 `www`，选一个作为主域名，另一个重定向至主域名。
3. 打开当前 DNS 服务商的解析面板。根域名通常添加主机记录 `@` 的 A 记录，`www` 通常添加 CNAME。**记录值逐项复制此项目当前显示的内容**，不要照搬其他项目的 IP 或 CNAME。如提示验证所有权，另添加指定 TXT。
4. 处理同一主机名冲突的 A、AAAA 或 CNAME 前先备份。保留邮件 MX 和既有验证记录。只改网站解析通常不必更换整个域名的 NS。
5. 等待 DNS 生效，检查 Vercel 显示配置有效、HTTPS 证书就绪，再用手机网络测试两个地址、重定向和图片。若设置了 `BLOG_PUBLIC_URL`，同步更新至最终主域名并重新部署。

参考 [Vercel 域名设置](https://vercel.com/docs/domains/working-with-domains/add-a-domain) 和 [HTTPS 证书说明](https://vercel.com/docs/domains/working-with-ssl)。

## 10 · 备份、升级与迁移

- **备份**。关闭控制台，私下备份整个工作目录，包括草稿、修订、原图和未提交的配置。`.update-backups/` 只备份更新器涉及的文件，不能代替内容备份。
- **升级模板**。在自己的最新站点副本中运行 `python update.py` 或双击 `update.bat`。工具读取 [GlassBlog-Starter 稳定发行版](https://github.com/1-xiaocaikun/GlassBlog-Starter/releases)，按 `glassblog-release.json` 核对受管程序文件。相同版本会跳过。遇到双方都修改的文件先停止，手动合并后再试。
- **验证并上线**。升级后在 `XHBlogs` 中运行 `npm run build`，确认内容和图片。核对 `git status`，使用正常 Git 流程提交所有升级文件及新版清单。更新器不会自动推送。安装失败时会回滚程序文件，如依赖安装被中断，分别进入两个目录运行 `npm ci`。
- **从原版迁移**。用模板新建站点，逐批复制已公开的文章、杂谈、说说和已获授权的配图。对照新配置逐项迁移资料，重新配置服务和 Git 远端。不要复制旧的 `.git`、控制台运行数据、旧更新器或整个配置目录。先用默认域名验证，再迁移自有域名。

## 11 · 常见问题

| 看到的现象 | 检查方法 |
| --- | --- |
| 找不到 Next.js 或构建命令 | Vercel 根目录应为 `XHBlogs`，确认锁文件已提交，构建命令使用 `npm run build` |
| 图片检查失败 | 依据日志查看引用页，核对大小写、文件是否提交、图片格式和图床权限。优先恢复本地原图 |
| 控制台只读或缺依赖 | 从 `run_me.py` 启动，检查 `my-blog-manager/startup.log`。只启动管理端 Next.js 服务不会启动 Python API |
| 目标未确认或推送失败 | 检查 `git remote -v`、当前分支、Git 登录、邮箱和仓库写入权限。确认后再发布，避免覆盖远端 |
| 页面仍是旧内容 | 先核对正确仓库、文件和分支，再看 Vercel 最新生产部署。修改环境变量后需重新部署 |
| 评论、聊天入口未出现 | 检查四项 Giscus 配置或服务端 API 密钥是否齐全，并在生产 HTTPS 域名测试 |

报告问题前请删去日志、截图中的用户名、本机路径、令牌、仓库私有地址和未公开内容。
