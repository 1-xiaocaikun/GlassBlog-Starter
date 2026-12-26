'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { siteConfig } from '../siteConfig';
import { useTheme } from './ThemeProvider';

const config = siteConfig.giscusConfig;
const origin = 'https://giscus.app';
const sessionKey = 'giscus-session';
const configured = !!(config.repo && config.repoId && config.category && config.categoryId);

export default function Comments({ thread }: { thread?: string }) {
  const path = usePathname();
  const term = thread || (path.replace(/\/$/,'') || '/');
  const { isDark } = useTheme();
  const theme = isDark ? 'transparent_dark' : 'light';
  const currentTheme = useRef(theme);
  const host = useRef<HTMLDivElement>(null);
  const [retry, refresh] = useState(0);
  const [status, setStatus] = useState<'loading'|'ready'|'failed'|'preview'>('loading');

  useEffect(()=>{
    currentTheme.current=theme;
    host.current?.querySelector('iframe')?.contentWindow?.postMessage({giscus:{setConfig:{theme}}},origin);
  },[theme]);

  useEffect(()=>{
    const node=host.current;
    if (!node || !configured) return;
    if (location.protocol !== 'https:') {
      setStatus('preview');
      return;
    }
    setStatus('loading');
    const url=new URL(location.href);
    const credential=url.searchParams.get('giscus');
    let session=credential || '';
    if (credential) {
      url.searchParams.delete('giscus');
      history.replaceState(history.state,'',url);
    }
    try {
      if (credential) localStorage.setItem(sessionKey,JSON.stringify(credential));
      else session=JSON.parse(localStorage.getItem(sessionKey)||'null') || '';
    } catch { /* Use the current session if storage is blocked. */ }
    // Avoid attaching the global client.js listeners again on every SPA transition.
    const frame=document.createElement('iframe');
    frame.title='GitHub 评论';
    frame.allow='clipboard-write';
    frame.className='w-full border-0';
    frame.style.height='0';
    frame.referrerPolicy='strict-origin';
    let timeout=0;
    const receive=(event:MessageEvent)=>{
      if (event.origin!==origin || event.source!==frame.contentWindow) return;
      const data=event.data?.giscus;
      if (!data) return;
      const error=String(data.error||'');
      if (data.signOut || (session && /Bad credentials|Invalid state value|State has expired/i.test(error))) {
        try { localStorage.removeItem(sessionKey); } catch {}
        refresh(n=>n+1);
        return;
      }
      if (error && !/Discussion not found|Unable to find Discussion|Discussion with the supplied/i.test(error)) {
        clearTimeout(timeout);
        setStatus('failed');
      } else if (Number.isFinite(data.resizeHeight) && data.resizeHeight>0) {
        frame.style.height=Math.ceil(data.resizeHeight)+'px';
        clearTimeout(timeout);
        setStatus(s=>s==='failed'?s:'ready');
      }
    };
    const start=()=>{
      const link=new URL(path,location.origin);
      if (thread) link.searchParams.set('comment',thread.slice('/moments/'.length));
      const params=new URLSearchParams({...config,term,strict:'1',theme:currentTheme.current,
        origin:link.href,backLink:link.href,reactionsEnabled:'1',inputPosition:'top',session});
      window.addEventListener('message',receive);
      frame.src=origin+'/zh-CN/widget?'+params;
      frame.onerror=()=>setStatus('failed');
      node.replaceChildren(frame);
      timeout=window.setTimeout(()=>setStatus('failed'),15000);
    };
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(item=>item.isIntersecting)) {observer.disconnect();start();}
    }, {rootMargin:'400px'});
    if (credential) node.scrollIntoView({block:'center'});
    if (credential || thread) start(); else observer.observe(node);
    return ()=>{
      clearTimeout(timeout);
      observer.disconnect();
      window.removeEventListener('message',receive);
      frame.remove();
    };
  },[path,term,thread,retry]);

  if (!configured) return null;
  return <section aria-label="评论区" className="w-full min-w-0 py-3 text-sm text-slate-600 dark:text-slate-300">
    {!configured || status==='preview' ? <p>评论预览 · {term} · 正式站使用 GitHub 登录留言</p> :
      status==='failed' ? <div role="status" className="flex flex-wrap gap-3">
        评论暂时无法加载
        <button className="text-indigo-500" onClick={()=>refresh(n=>n+1)}>重试</button>
        <a href={'https://github.com/'+config.repo+'/discussions'} target="_blank" rel="noreferrer">前往 GitHub ↗</a>
      </div> : status==='loading' ? <p>正在加载评论…</p> : null}
    <div ref={host} className={status==='failed'?'hidden':''}/>
  </section>;
}
