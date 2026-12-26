# GlassBlog-Starter

## Origins and terms

This noncommercial personal blog template builds on [heiehiehi / XinghuisamaBlogs](https://github.com/heiehiehi/XinghuisamaBlogs) 0.4.5 and its contributors. Changes include single-repository publishing, media validation, local editing, pet actions, neutral sample data, and an independent updater. The blog is distributed under [CC BY-NC 4.0](LICENSE). Credit the original creators, preserve notices and license links, and identify your changes. Commercial use is excluded.

The Big Fish character is a community creation based on work by @上善无形 and @ZipZipPipe. [PC2005-cloud / dsh-pet](https://github.com/PC2005-cloud/dsh-pet) licenses its code under MIT. The character, animations, conversions and screenshots featuring the character are shared under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Keep attribution and share adaptations under the same terms. See [asset credits](XHBlogs/public/pets/xhblogs-big-fish/ATTRIBUTION.txt), [Kai0809v’s animation contribution](https://github.com/heiehiehi/XinghuisamaBlogs/pull/30), [Lumid0uce’s sanitization contribution](https://github.com/heiehiehi/XinghuisamaBlogs/pull/32), [Bootstrap Icons MIT notice](XHBlogs/public/icons-license.txt) and [site notices](XHBlogs/public/NOTICE.txt). Other third-party works retain their own terms. The default playlist references three NetEase IDs from XinghuisamaBlogs. No audio files are included.

[中文完整教程](README.md) · [Create your own repository](https://github.com/1-xiaocaikun/GlassBlog-Starter/generate)

## What you get

A Next.js blog with Markdown, notes, short updates, albums, a timeline, search, music and an interactive pet. A local Python console is included for editing and publishing. Illustrations and posts belong to a fictional sample site.

[![Star Tide Post Office](XHBlogs/public/images/island.webp)](https://glassblog-test.vercel.app/)

[Open the demo](https://glassblog-test.vercel.app/). The template includes artwork from XinghuisamaBlogs and zjliao.top. It starts with an empty friends list and a shareable card for your site. The demo owner added their own links. Only the XHBlogs directory is deployed.

## Launch on Vercel

1. Sign in to GitHub. Choose **Use this template → Create a new repository**. Pick your personal account and a name such as `my-blog`. A private repository is a good default. Published pages are public. Review [Vercel’s Git requirements](https://vercel.com/docs/git) for private repositories.
2. Visit [Vercel](https://vercel.com/new), grant access to your new repository, and choose **Import**.
3. Set **Root Directory** to `XHBlogs`, **Framework Preset** to **Next.js**, and **Build Command** to `npm run build`. Keep the default output directory. No environment variables, Python setup or custom domain are needed for the first deployment.
4. Click **Deploy**, wait for **Ready**, then open the assigned URL. Edit the title in `XHBlogs/posts/hello.md` on GitHub, commit to the production branch and verify that the new title appears after deployment.

## Make it yours

Change `title`, `authorName`, `bio`, `signature`, `buildDate` and the image paths in [siteConfig.ts](XHBlogs/siteConfig.ts). Keep this public file free of secrets. Replace the about page, sample posts, contact placeholders, projects, friends and photos using the [Chinese guide](README.md). Files in `XHBlogs/public/images/` are served from `/images/`. Remove personal metadata before uploading.

Use Node.js 22 or 24 LTS and Git to preview locally. Replace the URL with your own.

```sh
git clone https://github.com/YOUR-NAME/my-blog.git
cd my-blog/XHBlogs
npm ci
npm run dev
```

Open the local URL printed by Next.js. Stop the server and run `npm run build` before publishing.

## Optional tools

- From the repository root run `python my-blog-manager/run_me.py` with Python 3.10+ or use `my-blog-manager/Start.bat` on Windows. The launcher initializes an ignored editing copy. Keep the console on your computer.
- Save edits locally, then use **同步 Blog** to sync the local website. Confirm your Git remote and branch in **项目仓库设置**. **仅同步源码** publishes site code and settings. **发布内容** publishes posts and deletions. Review deletion prompts carefully. The console uses a separate Git index, so fetch and compare before switching to manual pushes.
- Keep drafts and credentials out of Git. Enable comments with [Giscus](https://giscus.app/) and a public Discussions repository. Optional AI chat reads `DEEPSEEK_API_KEY` on the server. Review usage costs before enabling. External music availability varies.
- Back up local edits and drafts before running `python update.py`. It checks this template’s stable releases, protects personal content and stops on conflicts. Review the result before committing. For a separate domain, follow [Vercel’s instructions](https://vercel.com/docs/domains/working-with-domains/add-a-domain).

