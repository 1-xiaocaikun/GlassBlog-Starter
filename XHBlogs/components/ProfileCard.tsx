"use client";

import { imageUrl } from '@/lib/imageUrls';
import Link from 'next/link';
import { siteConfig } from '../siteConfig';
import ClientSocials from './ClientSocials';

export default function ProfileCard({ postCount, chatterCount, photoCount }: { postCount: number, chatterCount: number, photoCount: number }) {
  const signature = 'signature' in siteConfig ? siteConfig.signature?.trim() : '';
  const musicCount = new Set(siteConfig.cloudMusicIds.map(String).filter(id=>/^\d{1,20}$/.test(id))).size;
  return (
    <div
      className="md:col-span-7 rounded-3xl bg-white/40 dark:bg-slate-800/50 backdrop-blur-md border border-white/40 dark:border-white/10 shadow-xl p-5 sm:p-6 md:p-8 flex flex-col justify-between transition-all duration-700 hover:scale-[1.01] group relative overflow-hidden h-full min-h-[220px] md:min-h-[280px]"
    >
      <Link href="/about" className="flex items-start justify-between relative z-10">
        <div className="flex items-center gap-4 md:gap-6 w-full">
          <div className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-xl md:rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-500 p-1 shadow-lg flex-shrink-0 transition-transform duration-500 group-hover:rotate-3">
            <img src={imageUrl(siteConfig.avatarUrl)} alt="avatar" className="w-full h-full rounded-lg md:rounded-xl object-cover bg-white" />
          </div>
          <div className="flex-1 min-w-0">
            {/* 🌟 核心修复点：
                1. 增加了 pb-1 (padding-bottom) 给字母降部留空间
                2. 增加了 leading-snug 确保行高不至于太扁
            */}
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 dark:text-white mb-1 md:mb-2 pb-1 leading-snug tracking-wider transition-colors duration-700 truncate">
              {siteConfig.authorName}
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-slate-700 dark:text-slate-300 font-medium leading-relaxed max-w-md whitespace-pre-line wrap-anywhere transition-colors duration-700 line-clamp-2 md:line-clamp-none">
              {siteConfig.bio}
            </p>
            {signature && (
              <p className="mt-2 md:mt-3 max-w-md border-l-2 border-indigo-400/50 pl-3 text-xs sm:text-sm leading-relaxed italic text-indigo-700 dark:text-indigo-300 whitespace-pre-line wrap-anywhere transition-colors duration-700">
                {signature}
              </p>
            )}
          </div>
        </div>
      </Link>

      <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-1 justify-around divide-x divide-slate-400/20">
          <StatItem href="/timeline" count={postCount} label="文章" color="text-indigo-600 dark:text-indigo-400" />
          <StatItem href="/chatter" count={chatterCount} label="杂谈" color="text-purple-600 dark:text-purple-400" />
          <StatItem href="/photowall" count={photoCount} label="照片" color="text-pink-600 dark:text-pink-400" />
          <StatItem href="/music" count={musicCount} label="音乐" color="text-teal-600 dark:text-teal-400" />
        </div>
        <ClientSocials />
      </div>
    </div>
  );
}

function StatItem({ count, label, color, href }: { href:string; count: number, label: string, color: string }) {
  return (
    <Link href={href} className="min-w-12 flex-1 text-center group/stat px-1">
      <div className={`text-xl md:text-2xl font-black ${color} transition-transform group-hover/stat:scale-110`}>{count}</div>
      <div className="text-[9px] md:text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mt-0.5">{label}</div>
    </Link>
  );
}
