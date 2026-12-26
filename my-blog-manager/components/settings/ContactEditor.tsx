'use client';
import { useRef, useState } from 'react';
import ClientSocials, { ContactIcon, labels, type Contact } from '../ClientSocials';

const field = 'mt-1 block w-full min-w-0 rounded-xl border border-slate-200 bg-white/70 px-3 py-2 text-sm text-slate-800 focus:ring-2 focus:ring-indigo-400 dark:border-slate-600 dark:bg-slate-800 dark:text-white';
const tool = 'size-8 rounded-lg hover:bg-indigo-400/20 disabled:opacity-25';
const icons = { link: '通用链接', ...labels };
const actions = { copy: '复制账号', url: '打开网页', email: '发送邮件', qr: '显示二维码' };

async function readPicture(file: File, max: number) {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 5*1024*1024)
    throw Error('请使用 5 MB 以内的 PNG、JPEG 或 WebP');
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, max / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);
    const png = canvas.toDataURL('image/png');
    if (png.length > 360000) throw Error('图片过大，请先裁掉二维码周围的背景');
    return png;
  } finally { image.close(); }
}

export default function ContactEditor({ items, change }: { items: Contact[]; change: (next: Contact[]) => void }) {
  const [open, setOpen] = useState('');
  const [error, setError] = useState('');
  const [drag, setDrag] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const latest = useRef(items);
  latest.current = items;
  function patch(id: string, values: Partial<Contact>) {
    change(latest.current.map(i => i.id === id ? {...i,...values} : i));
  }
  function move(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || to >= items.length) return;
    const next = [...items];
    next.splice(to, 0, ...next.splice(from,1));
    change(next);
  }
  function upload(item: Contact, key: 'qr' | 'image') {
    const src = item[key];
    return <div className="flex flex-wrap items-center gap-2">
      {src && <img className={key === 'qr' ? 'size-24 object-contain' : 'size-8 object-contain'} src={src} alt="本机预览" />}
      <label className="cursor-pointer rounded-xl bg-indigo-500/10 px-3 py-2 text-sm text-indigo-600 focus-within:ring-2 dark:text-indigo-300">
        {key === 'qr' ? '选择二维码' : '上传图标'}
        <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setError('');
          try { patch(item.id, { [key]: await readPicture(file, key === 'qr' ? 512 : 96) }); }
          catch (err) { setError(err instanceof Error ? err.message : '图片读取失败'); }
        }}/>
      </label>
      {src && <button className="text-xs" type="button" onClick={() => patch(item.id,{ [key]: '' })}>移除图片</button>}
    </div>;
  }
  return <section className="col-span-full space-y-3 border-t border-slate-300/40 pt-5 text-sm">
    <div className="flex items-center justify-between">
      <h3 className="font-bold">联系方式</h3>
      <button type="button" className="rounded-xl bg-indigo-500 px-3 py-2 text-sm font-semibold text-white" onClick={() => {
        const id = 'custom-' + crypto.randomUUID();
        change([...items,{ id, name:'', action:'copy', icon:'link', value:'', hint:'', visible:true }]);
        setOpen(id);
      }}>＋ 新增联系方式</button>
    </div>
    <p className="text-xs leading-5 text-slate-500 dark:text-slate-300">拖动左侧手柄或用箭头调整顺序。隐藏或留空的项目仅保留在本机，图片不上传图床。已发布的历史版本可能保留副本。</p>
    <ClientSocials items={items} />
    <div ref={list} className="space-y-2">
      {items.map((item,n) => <div key={item.id} data-contact={item.id}
        className={'rounded-2xl border border-white/50 bg-white/40 p-2 dark:bg-slate-900/40 ' + (drag===item.id ? 'ring-2 ring-indigo-400' : '')}>
        <div className="flex flex-wrap items-center gap-1">
          <span aria-hidden="true" className="cursor-grab touch-none select-none px-1 py-2 text-lg text-slate-500"
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(item.id); }}
            onPointerUp={e => {
              setDrag('');
              if (drag !== item.id || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const target = document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-contact]');
              if (target && list.current?.contains(target)) move(n, items.findIndex(i => i.id === target.dataset.contact));
            }}
            onLostPointerCapture={() => setDrag('')}>⠿</span>
          <button type="button" aria-expanded={open===item.id} className="flex min-w-20 flex-1 items-center gap-2 py-2 text-left font-semibold"
            onClick={() => setOpen(open === item.id ? '' : item.id)}>
            <ContactIcon item={item}/><span className="truncate">{item.name || '未命名'}</span>
            <span className="text-xs text-slate-500">{open===item.id ? '收起' : '编辑'}</span>
          </button>
          <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={item.visible}
            onChange={e => patch(item.id,{visible:e.target.checked})}/>公开</label>
          <button type="button" className={tool} aria-label={'上移'+item.name} disabled={!n} onClick={() => move(n,n-1)}>↑</button>
          <button type="button" className={tool} aria-label={'下移'+item.name} disabled={n===items.length-1} onClick={() => move(n,n+1)}>↓</button>
        </div>
        {open===item.id && <div className="grid gap-3 p-2 text-xs md:grid-cols-2">
          <label>名称<input className={field} maxLength={40} value={item.name} onChange={e=>patch(item.id,{name:e.target.value})}/></label>
          <label>悬停或长按提示<input className={field} maxLength={120} placeholder="默认显示名称" value={item.hint} onChange={e=>patch(item.id,{hint:e.target.value})}/></label>
          <label>点击行为<select className={field} value={item.action} onChange={e=>patch(item.id,{action:e.target.value as Contact['action']})}>
            {Object.entries(actions).map(([id,text])=><option key={id} value={id}>{text}</option>)}
          </select></label>
          {item.action === 'qr' ? upload(item,'qr') : <label>{item.action === 'url' ? 'HTTPS 网址' : item.action === 'email' ? '邮件地址' : '复制内容'}
            <input className={field} value={item.value} maxLength={1024} onChange={e=>patch(item.id,{value:e.target.value})}/></label>}
          <label>内置图标<select className={field} value={item.icon} onChange={e=>patch(item.id,{icon:e.target.value as Contact['icon'],image:''})}>
            {Object.entries(icons).map(([id,text])=><option key={id} value={id}>{text}</option>)}
          </select></label>
          {upload(item,'image')}
          {item.id.startsWith('custom-') && <button type="button" className="w-fit text-rose-600" onClick={() => {
            change(items.filter(i=>i.id!==item.id)); setOpen('');
          }}>删除此项</button>}
        </div>}
      </div>)}
    </div>
    {error && <p role="alert" className="text-rose-600">{error}</p>}
  </section>;
}
