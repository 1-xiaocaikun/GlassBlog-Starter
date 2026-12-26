'use client';

import { useEffect, useRef, useState } from 'react';
import published from '../data/contacts.json';
import { siteConfig } from '../siteConfig';

// Bootstrap Icons (MIT). See /icons-license.txt.
const icons = {
  qq: <svg aria-hidden="true" className="size-5" fill="currentColor" viewBox="0 0 24 24">
    <path d="M12 1C7.7 1 5.1 4.85 5.1 10.3 3.82 12.9 2.4 17 2.9 19c.14.57 1.51-.77 2.16-2.17.38 1.81 1.16 3.31 2.04 4.25-1 .32-2.4 1.08-2.18 1.56.2.46 4.72.44 7.08.22 2.36.22 6.88.24 7.08-.22.22-.48-1.18-1.24-2.18-1.56.88-.94 1.66-2.44 2.04-4.25.65 1.4 2.02 2.74 2.16 2.17.5-2-.92-6.1-2.2-8.7C18.9 4.85 16.3 1 12 1Z"/>
  </svg>,
  link: <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M10 14l4-4m-6 1-2 2a4 4 0 0 0 5.7 5.7l3-3m1.3-3 2-2A4 4 0 0 0 12.3 5l-3 3"/>
  </svg>,
  wechat: <svg aria-hidden="true" className="size-5" fill="currentColor" viewBox="0 0 16 16">
  <path d="M11.176 14.429c-2.665 0-4.826-1.8-4.826-4.018 0-2.22 2.159-4.02 4.824-4.02S16 8.191 16 10.411c0 1.21-.65 2.301-1.666 3.036a.32.32 0 0 0-.12.366l.218.81a.6.6 0 0 1 .029.117.166.166 0 0 1-.162.162.2.2 0 0 1-.092-.03l-1.057-.61a.5.5 0 0 0-.256-.074.5.5 0 0 0-.142.021 5.7 5.7 0 0 1-1.576.22M9.064 9.542a.647.647 0 1 0 .557-1 .645.645 0 0 0-.646.647.6.6 0 0 0 .09.353Zm3.232.001a.646.646 0 1 0 .546-1 .645.645 0 0 0-.644.644.63.63 0 0 0 .098.356"/>
  <path d="M0 6.826c0 1.455.781 2.765 2.001 3.656a.385.385 0 0 1 .143.439l-.161.6-.1.373a.5.5 0 0 0-.032.14.19.19 0 0 0 .193.193q.06 0 .111-.029l1.268-.733a.6.6 0 0 1 .308-.088q.088 0 .171.025a6.8 6.8 0 0 0 1.625.26 4.5 4.5 0 0 1-.177-1.251c0-2.936 2.785-5.02 5.824-5.02l.15.002C10.587 3.429 8.392 2 5.796 2 2.596 2 0 4.16 0 6.826m4.632-1.555a.77.77 0 1 1-1.54 0 .77.77 0 0 1 1.54 0m3.875 0a.77.77 0 1 1-1.54 0 .77.77 0 0 1 1.54 0"/>
</svg>,
  github: <svg aria-hidden="true" className="size-5" fill="currentColor" viewBox="0 0 16 16">
  <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8"/>
</svg>,
  email: <svg aria-hidden="true" className="size-5" fill="currentColor" viewBox="0 0 16 16">
  <path d="M0 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v.217l7 4.2 7-4.2V4a1 1 0 0 0-1-1zm13 2.383-4.708 2.825L15 11.105zm-.034 6.876-5.64-3.471L8 9.583l-1.326-.795-5.64 3.47A1 1 0 0 0 2 13h12a1 1 0 0 0 .966-.741M1 11.105l4.708-2.897L1 5.383z"/>
</svg>,
  starRail: <svg aria-hidden="true" className="size-5" fill="currentColor" viewBox="0 0 24 24"><path d="M13 0l1.9 9.2L23 12l-8.1 2.4L12 24l-2-9.1L1 12l9.6-2.7z"/><ellipse cx="12" cy="12" rx="13" ry="4" transform="rotate(-38 12 12)" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>,
};
export const labels = { qq:'QQ 号', wechat:'微信号', github:'GitHub', email:'邮箱', starRail:'星穹铁道 UID' };
export type Contact = {
  id: string; name: string; hint: string; value: string; visible: boolean;
  action: 'copy' | 'url' | 'email' | 'qr'; icon: keyof typeof icons;
  image?: string; qr?: string;
};
export function defaultContacts(social: Record<string,string>, hidden: string[] = []): Contact[] {
  return (Object.keys(labels) as (keyof typeof labels)[]).map(id => ({
    id, name: labels[id], icon: id, hint: '', visible: !hidden.includes(id),
    value: social[id] || '', action: id === 'github' ? 'url' : 'copy',
  }));
}
export function ContactIcon({ item }: { item: Contact }) {
  return item.image ? <img className="size-5 rounded object-contain" alt="" draggable={false} src={item.image} /> : icons[item.icon] || icons.link;
}
const style = 'inline-flex size-9 items-center justify-center rounded-xl border border-white/50 bg-white/60 text-slate-700 shadow-sm transition hover:bg-indigo-500 hover:text-white focus-visible:ring-2 dark:border-white/10 dark:bg-slate-700/70 dark:text-slate-100';


const configured: Contact[] = (published.items as Contact[] | null) ?? defaultContacts(siteConfig.social);
export default function ClientSocials({ items = configured }: { items?: Contact[] }) {
  const [note, setNote] = useState('');
  const [hint, setHint] = useState('');
  const [qr, setQr] = useState<Contact>();
  const modal = useRef<HTMLDialogElement>(null);
  const timer = useRef(0);
  const held = useRef(false);
  const origin = useRef([0,0]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(''), 2500);
    return () => clearTimeout(id);
  }, [note]);
  useEffect(() => { if (qr) modal.current?.showModal(); }, [qr]);
  async function activate(item: Contact) {
    setHint('');
    const value = item.value.trim();
    if (item.action === 'qr') return setQr(item);
    if (item.action === 'url') {
      if (/^https:\/\/[^\s]+$/i.test(value)) window.open(value, '_blank', 'noopener,noreferrer');
      return;
    }
    if (item.action === 'email') {
      if (/^[^\s?&#%]+@[^\s?&#%]+$/.test(value)) window.location.assign('mailto:' + value);
      return;
    }
    try { await navigator.clipboard.writeText(value); setNote(item.name + '已复制'); }
    catch { window.prompt('请手动复制' + item.name, value); }
  }
  const shown = items.filter(i => i.visible && i.name.trim() && (i.action === 'qr' ? i.qr : i.value.trim()));
  if (!shown.length) return null;
  return <div className="relative flex flex-wrap justify-center gap-2">
    {shown.map(item => {
      const tip = item.hint.trim() || item.name;
      return <button key={item.id} type="button" aria-label={(item.action === 'copy' ? '复制' : '') + item.name}
        className={style + ' touch-manipulation select-none [-webkit-touch-callout:none]'}
        onPointerEnter={e => { if (e.pointerType === 'mouse') setHint(tip); }}
        onPointerLeave={() => { clearTimeout(timer.current); setHint(''); }}
        onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setHint(tip); }}
        onBlur={() => setHint('')}
        onContextMenu={e => e.preventDefault()}
        onPointerDown={e => {
          held.current = false;
          clearTimeout(timer.current);
          if (e.pointerType === 'mouse') return;
          origin.current = [e.clientX,e.clientY];
          timer.current = window.setTimeout(() => { held.current = true; setNote(tip); }, 500);
        }}
        onPointerMove={e => {
          if (Math.hypot(e.clientX-origin.current[0],e.clientY-origin.current[1]) > 10) clearTimeout(timer.current);
        }}
        onPointerUp={() => clearTimeout(timer.current)}
        onPointerCancel={() => clearTimeout(timer.current)}
        onClick={e => { if (!held.current || !e.detail) void activate(item); held.current = false; }}>
        <ContactIcon item={item} />
      </button>;
    })}
    {(note || hint) && <span role="status" className="pointer-events-none absolute bottom-full z-30 mb-2 w-max max-w-full break-words rounded-2xl bg-slate-900 px-3 py-1.5 text-center text-xs text-white">{note || hint}</span>}
    {qr && <dialog ref={modal} aria-label={qr.name} onClose={() => setQr(undefined)}
      className="m-auto w-72 max-w-[90vw] rounded-3xl bg-white p-5 text-slate-800 shadow-xl backdrop:bg-slate-900/50">
      <div className="flex items-center justify-between gap-2 font-bold">{qr.name}
        <button type="button" aria-label="关闭二维码" className="size-9 rounded-full bg-slate-100" onClick={() => modal.current?.close()}>×</button>
      </div>
      <img src={qr.qr} alt={qr.name + '二维码'} className="mt-2 aspect-square w-full object-contain" />
    </dialog>}
  </div>;
}
