// siteConfig.ts - 你的全站“控制中心”

export const siteConfig = {
  // 1. 网站标题与博主信息
  title: "星汐邮局",
  faviconUrl: "/images/portrait.webp",
  authorName: "小汐",
  bio: "住在海边的插画师，周末去邮局值班。\n喜欢拍云、听歌，也给猫画肖像。",
  signature: "寄给你一片刚刚晒干的海。",

  navTitle: "星汐",

  // 👇 【新增】导航栏中间的那个后缀/分隔符（默认是 の）
  navSuffix: "✦",

  navAfter: "邮局",

  // 2. 头像设置 (支持网络链接，或将图片放入 public 文件夹后使用 "/me.jpg")
  avatarUrl: "/images/portrait.webp",

  // 3. 网站背景设置 (二选一)
  // 图片背景用 bgImages，渐变背景将 useGradient 设为 true
  useGradient: false,
  themeColors: ["#a18cd1", "#fbc2eb", "#a1c4fd", "#c2e9fb"], // 呼吸流动的颜色组合
  // 设置壁纸组后，优先显示当前组内的图片。
  bgGroups: [],
  activeBgGroup: "default",
  bgImages: ["/images/tide.webp", "/images/lanterns.webp", "/images/bridge.webp"],

  // 4. 文章默认封面图 (当 Markdown 没写 cover 时显示)
  defaultPostCover: "/images/desk.webp",

  // 5. 首页照片墙预览图
  photoWallImage: "/images/island.webp",
  cloudMusicIds: ["1809646618", "3361076230", "1859390262"],
  social: {
    github: "",
    email: "",
    qq: "",
    wechat: "",
    starRail: "",
  },
  counts: {
    photos: 6,
  },
  chatterTitle: "柜台边的杂谈",
  chatterDescription: "等墨水晾干的几分钟，适合写点小事。",


  // 👇 【新增】：全局背景弹幕配置
  danmakuList: ["今天的信已投递 ✉", "鲸鱼从灯塔上空游过", "窗台的猫睡着了", "下一班船，开往夏天", "记得带一支笔", "请收下这枚月亮邮戳"],
  giscusConfig: {
    repo: "",
    repoId: "",
    category: "",
    categoryId: "",
  },
  buildDate: "2026-06-01T09:00",
  footerBadges: [{"name": "Next.js 16", "color": "text-sky-500", "svg": "<path d=\"M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z\"/>"}, {"name": "React 19", "color": "text-cyan-400", "svg": "<path d=\"M12 22.6l-9.8-5.6V5.6L12 0l9.8 5.6v11.4l-9.8 5.6zm-8.2-6.5l8.2 4.7 8.2-4.7V7.5L12 2.8 3.8 7.5v8.6z\"/>"}, {"name": "Tailwind 4", "color": "text-teal-400", "svg": "<path d=\"M12.001,4.8c-3.2,0-5.2,1.6-6,4.8c1.2-1.6,2.6-2.2,4.2-1.8c0.913,0.228,1.565,0.89,2.288,1.624C13.666,10.618,15.027,12,18.001,12 c3.2,0,5.2-1.6,6-4.8c-1.2,1.6-2.6,2.2-4.2,1.8c-0.913-0.228-1.565-0.89-2.288-1.624C16.337,6.182,14.976,4.8,12.001,4.8z M6.001,12c-3.2,0-5.2,1.6-6,4.8c1.2-1.6,2.6-2.2,4.2-1.8c0.913,0.228,1.565,0.89,2.288,1.624c1.177,1.194,2.538,2.576,5.512,2.576 c3.2,0,5.2-1.6,6-4.8c-1.2,1.6-2.6,2.2-4.2,1.8c-0.913-0.228-1.565-0.89-2.288-1.624C10.337,13.382,8.976,12,6.001,12z\"/>"}],
  icpConfig: {
    name: "",
    link: "",
  },
  // ICP 备案（工信部），支持留空：name 为空时页脚不展示
  govIcpConfig: {
    name: "",
    link: "",
  },
  policeIcpConfig: {
    name: "",
    link: "",
  },
  deepseekConfig: {
    modelId: "deepseek-flash",
    systemPrompt: "你是博客的友好向导。请用简短自然的中文回答。",
    maxOutputTokens: 150,
    temperature: 0.85,
  },

  // 友链页会把 {origin} 替换成当前站点的完整域名。
  friendLinkApplyFormat: "名称：星汐邮局\n简介：小汐的海边插画与日常手记\n链接：{origin}\n头像：{origin}/images/portrait.webp",

};
