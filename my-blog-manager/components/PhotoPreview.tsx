'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export type PhotoSelection = {
  images: { url: string; caption?: string }[];
  index: number;
};

const button = 'grid size-11 shrink-0 place-items-center rounded-full border border-white/20 bg-slate-900/60 text-white shadow-lg backdrop-blur-md transition hover:bg-white/20 focus-visible:outline-2 disabled:opacity-30';

export default function PhotoPreview({ selection, close }: { selection: PhotoSelection; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(selection.index);
  const count = selection.images.length;
  const photo = selection.images[index];
  const multiple = count > 1;
  const edge = index === 0 ? '已经是第一张啦～' : index === count - 1 ? '已经是最后一张啦～' : '';
  function step(direction: number) {
    setIndex(i => Math.max(0, Math.min(count - 1, i + direction)));
  }
  useEffect(() => {
    const element = dialog.current!;
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    element.showModal();
    function keydown(e: KeyboardEvent) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    }
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      element.close();
      document.documentElement.style.overflow = before;
    };
  }, [count]);

  return <dialog ref={dialog} aria-label="照片预览"
    className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none select-none bg-slate-950/95 p-0 text-white backdrop:bg-black/70 open:flex open:flex-col"
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === e.currentTarget) close(); }}
    >
    <button type="button" className={button + ' absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-10'} aria-label="关闭预览" onClick={close}>
      <X size={22}/>
    </button>
    <div className="flex min-h-0 flex-1 items-center justify-center px-2 pt-12 sm:px-16 [touch-action:pan-y_pinch-zoom]"
      onClick={e => { if (e.target === e.currentTarget) close(); }}
      onTouchStart={e => {
        const t = e.touches[0];
        touch.current = e.touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1.01
          ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchMove={e => { if (e.touches.length !== 1) touch.current = null; }}
      onTouchCancel={() => { touch.current = null; }}
      onTouchEnd={e => {
        const start = touch.current;
        touch.current = null;
        if (!start || e.touches.length || (window.visualViewport?.scale ?? 1) > 1.01) return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
      }}>
      <img key={index} src={photo.url} alt={photo.caption || '全屏照片'} draggable={false}
        className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"/>
    </div>
    <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-3 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {multiple && <button type="button" aria-label="上一张" disabled={!index} onClick={() => step(-1)}
        className={button + ' sm:absolute sm:left-5 sm:top-1/2 sm:-translate-y-1/2'}><ChevronLeft/></button>}
      <div aria-live="polite" aria-atomic="true" className="min-w-0 flex-1 text-center text-sm">
        {photo.caption && <p className="mb-1 max-h-16 overflow-auto break-words">{photo.caption}</p>}
        {multiple && <p className="tabular-nums text-white/80">{index + 1} / {count}
          <span className="mt-1 block h-5 text-xs text-indigo-200">{edge}</span></p>}
      </div>
      {multiple && <button type="button" aria-label="下一张" disabled={index === count - 1} onClick={() => step(1)}
        className={button + ' sm:absolute sm:right-5 sm:top-1/2 sm:-translate-y-1/2'}><ChevronRight/></button>}
    </div>
  </dialog>;
}
