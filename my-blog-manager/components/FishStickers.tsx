'use client';
import { useEffect, useRef, useState } from 'react';
import { fishAssets, loadClip } from './fishClips';

const designs = [
  ['praise', '厉害了我的鲸！', '#e0e7ff'], ['lion', '喜气洋洋', '#ffe4e6'],
  ['cat', '今天也要贴贴', '#fce7f3'], ['gift', '送你小惊喜', '#fef3c7'],
  ['melon', '一起吃瓜呀', '#d1fae5'], ['cube', '小脑袋转呀转', '#cffafe'],
];

type Sticker = { id: number; design: number };
function Card({ item, index, remove }: { item: Sticker; index: number; remove: (id: number) => void }) {
  const [id, label, tint] = designs[item.design];
  const [point, move] = useState<{ x: number; y: number }>();
  const start = useRef<{ x: number; y: number } | null>(null);
  const picture = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => remove(item.id), 15000);
    return () => clearTimeout(timer);
  }, [item.id, remove]);
  useEffect(() => {
    let done = false;
    let url = '';
    const img = new Image();
    // Capture one still, so multiple stickers never run multiple animation loops.
    function draw(source: CanvasImageSource, width: number, height: number) {
      const ctx = picture.current?.getContext('2d');
      if (!ctx || done) return;
      const scale = (id === 'praise' ? 256 : 510) / Math.max(width, height);
      ctx.drawImage(source, 128-width*scale/2, 128-height*scale/2, width*scale, height*scale);
    }
    img.onload = () => draw(img, img.width, img.height);
    const fallback = () => { img.onerror = null; img.src = fishAssets + '/praise.png'; };
    if (id === 'praise') fallback();
    else {
      img.onerror = fallback;
      void loadClip(id).then(async blob => {
        // Most clips start in the same idle pose. Pick a frame during the trick.
        if (!done && typeof ImageDecoder !== 'undefined') {
          let decoder: ImageDecoder | undefined;
          try {
            decoder = new ImageDecoder({ type: 'image/webp', data: await blob.arrayBuffer() });
            const { image } = await decoder.decode({ frameIndex: 64 });
            draw(image, image.displayWidth, image.displayHeight);
            image.close();
            return;
          } catch { /* Older browsers can still draw the first frame. */ }
          finally { decoder?.close(); }
        }
        if (!done) img.src = url = URL.createObjectURL(blob);
      }).catch(() => { if (!done) fallback(); });
    }
    return () => { done = true; img.onload = img.onerror = null; if (url) URL.revokeObjectURL(url); };
  }, [id]);
  return <div className="pointer-events-auto absolute w-[min(38vw,160px)] touch-none select-none rounded-2xl border-4 border-white p-1 shadow-xl"
    style={{ background: tint, left: point ? point.x : 'calc(50% - 86px + '+ index*34 +'px)', top: point ? point.y : 'calc(23% + '+index*34+'px)', rotate: (index%2 ? 7 : -5)+'deg' }}
    onPointerDown={e => {
      if (e.button || (e.target as Element).closest('button')) return;
      const el = e.currentTarget;
      start.current = { x: e.clientX - el.offsetLeft, y: e.clientY - el.offsetTop };
      el.setPointerCapture(e.pointerId);
    }}
    onLostPointerCapture={() => { start.current = null; }}
    onPointerMove={e => {
      if (!start.current) return;
      const el = e.currentTarget;
      move({ x: Math.max(0, Math.min(innerWidth-el.offsetWidth-16, e.clientX-start.current.x)),
        y: Math.max(0, Math.min(innerHeight-el.offsetHeight-16, e.clientY-start.current.y)) });
    }}>
    <canvas ref={picture} width={256} height={256} className="w-full rounded-xl" />
    <p className="pb-1 text-center text-sm font-bold text-slate-700">{label}</p>
    <button type="button" aria-label="关闭贴纸" className="absolute -right-2 -top-2 size-8 rounded-full bg-white text-lg text-slate-600 shadow" onClick={() => remove(item.id)}>×</button>
  </div>;
}

export default function FishStickers({ count }: { count: number }) {
  const [items, set] = useState<Sticker[]>([]);
  const remove = useRef((id: number) => set(prev => prev.filter(x => x.id !== id)));
  useEffect(() => {
    if (!count) return;
    const random = Math.floor(Math.random()*designs.length);
    set(prev => {
      const design = prev.some(x => x.design === random)
        ? designs.findIndex((_, i) => !prev.some(x => x.design === i)) : random;
      return [...prev, { id: count, design }].slice(matchMedia('(max-width: 767px)').matches ? -2 : -3);
    });
  }, [count]);
  useEffect(() => {
    const media = matchMedia('(max-width: 767px)');
    function trim() { if (media.matches) set(prev => prev.slice(-2)); }
    media.addEventListener('change', trim);
    return () => media.removeEventListener('change', trim);
  }, []);
  return <div className="pointer-events-none fixed inset-0">
    {items.map((item,index) => <Card key={item.id} item={item} index={index} remove={remove.current} />)}
  </div>;
}
