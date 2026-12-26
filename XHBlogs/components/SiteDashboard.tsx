"use client";

import { useEffect, useState } from 'react';
// 🌟 引入咱们的控制中心配置
import { siteConfig } from '../siteConfig';

export default function SiteDashboard() {
  const [timeStr, setTimeStr] = useState('');
  const [uptimeStr, setUptimeStr] = useState('');

  // 🌟 从配置中读取建站时间
  const started = Date.parse(siteConfig.buildDate);
  const startDate = Number.isFinite(started) ? started : Date.parse('2026-03-23T00:00:00');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      // 格式化当前时间为 HH:MM:SS
      setTimeStr(now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }));

      // 计算运行时间
      const diff = Math.max(0, now.getTime() - startDate);
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      setUptimeStr(`${days}天 ${hours}小时`);
    };

    updateTime(); // 初始执行一次
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, [startDate]);

  const filings = [siteConfig.icpConfig, siteConfig.govIcpConfig, siteConfig.policeIcpConfig]
    .filter(item => item?.name?.trim());
  const fullRow = filings.length > 2;

  return (
    <div data-site-dashboard className="@container overflow-hidden rounded-3xl border border-white/40 bg-white/40 shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-slate-800/50">
      <div className="flex flex-col items-stretch @2xl:flex-row">
        <div className="relative flex shrink-0 items-center justify-center bg-slate-900 px-5 py-3 font-mono text-2xl font-black tracking-wide text-white tabular-nums shadow-inner dark:bg-black @2xl:min-h-[72px] @5xl:px-7 @5xl:text-[28px]">
          <span className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent" />
          {timeStr || '00:00:00'}
          <span className="absolute inset-x-0 top-1/2 h-px bg-black/50" />
        </div>
        <div className={`flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-4 gap-y-3 px-3 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 @5xl:px-5 @5xl:text-[13px] ${fullRow ? '@2xl:gap-x-8' : '@4xl:justify-between'}`}>
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="size-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
            <span>系统已稳定运行：<strong className="font-bold text-indigo-600 dark:text-indigo-400">{uptimeStr}</strong></span>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {siteConfig.footerBadges?.map((badge, index) => (
              <span key={index} className="flex items-center gap-1 whitespace-nowrap rounded-md border border-white/40 bg-white/50 px-1.5 py-1 text-xs shadow-sm dark:border-slate-600 dark:bg-slate-700/50">
                <svg aria-hidden="true" className={'size-3.5 ' + badge.color} fill="currentColor" viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: badge.svg }} />
                {badge.name}
              </span>
            ))}
          </div>
          <a href="/NOTICE.txt" target="_blank" rel="noopener noreferrer" className="hover:underline">来源与许可</a>
          {filings.length > 0 && (
            <div aria-label="网站备案" className={`flex max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs tabular-nums ${fullRow
              ? 'w-full border-t border-slate-400/20 pt-2.5'
              : '@2xl:w-full @4xl:w-auto'}`}>
              {filings.map(({ name, link }) => {
                const href = link?.trim();
                return (
                  <span key={name} className="max-w-full text-center [overflow-wrap:anywhere]">
                    {/^https?:\/\//i.test(href)
                      ? <a href={href} target="_blank" rel="noopener noreferrer"
                          className="underline decoration-dashed decoration-slate-400/70 underline-offset-4 transition-colors hover:text-indigo-500">{name}</a>
                      : name}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
