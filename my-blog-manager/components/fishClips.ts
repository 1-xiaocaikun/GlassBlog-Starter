import { useEffect, useRef } from 'react';

export const fishAssets = '/pets/xhblogs-big-fish';
// Cache compressed bytes only. Each playback gets its own animation clock,
// including one-shot WebP files that the browser would otherwise freeze.
const clips = new Map<string, Promise<Blob>>();
export function loadClip(id: string) {
  const cached = clips.get(id);
  if (cached) return cached;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  const task = fetch(fishAssets + '/' + id + '.webp', { signal: controller.signal })
    .then(async r => {
      if (!r.ok) throw new Error('Clip unavailable');
      const blob = await r.blob();
      if (!blob.size) throw new Error('Empty clip');
      return blob;
    })
    .catch(error => { clips.delete(id); throw error; })
    .finally(() => clearTimeout(timer));
  clips.set(id, task);
  return task;
}

export function forgetClip(id: string) { clips.delete(id); }

export function useVisibleClips(open: boolean) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = list.current;
    if (!open || !root || !window.IntersectionObserver) return;
    const queue = new Set<string>();
    let active = 0;
    function pump() {
      while (active < 2 && queue.size) {
        const id = queue.values().next().value!;
        queue.delete(id);
        active++;
        void loadClip(id).catch(() => {}).finally(() => { active--; pump(); });
      }
    }
    const observer = new IntersectionObserver(entries => {
      for (const item of entries) {
        const id = (item.target as HTMLElement).dataset.clip!;
        if (item.isIntersecting) queue.add(id);
        else queue.delete(id);
      }
      pump();
    }, { root: root.parentElement });
    root.querySelectorAll('[data-clip]').forEach(button => observer.observe(button));
    return () => { observer.disconnect(); queue.clear(); };
  }, [open]);
  return list;
}
