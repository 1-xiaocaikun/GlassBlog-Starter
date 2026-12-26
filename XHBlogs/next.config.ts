import { copyFileSync, existsSync } from 'node:fs';
import type { NextConfig } from "next";

if (process.env.VERCEL && process.env.NODE_ENV === 'production' && !existsSync('public/image-mirrors.json')) {
  throw new Error('缺少图片完整性检查，请使用 npm run build');
}
// Development uses the last complete desktop snapshot.
if (!existsSync('public/image-mirrors.json') || process.env.NODE_ENV === 'development') {
  copyFileSync('data/picbed.json', 'public/image-mirrors.json');
}

const nextConfig: NextConfig = {
  outputFileTracingExcludes: { "/*": ["./.picbed-cache/**/*"] },
  // 🚨 核心修改 1：关掉纯静态导出，让 Vercel 帮你把 API 跑起来！
  // output: 'export',

  // 🚨 核心修改 2：Vercel 不需要强制加斜杠，关掉它能避免很多 API 路径匹配错误
  // trailingSlash: true,

  // 下面这些可以保留
  images: {
    unoptimized: true,
  },

};

export default nextConfig;
