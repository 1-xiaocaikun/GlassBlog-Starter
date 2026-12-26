'use client';
import { useEffect, useState } from 'react';

const key = 'xhblogs:big-fish:hidden';
let dismissed = false;
let mounted = false;
function notify() { window.dispatchEvent(new Event(key)); }
function setHidden(value: boolean) {
  dismissed = value;
  try { localStorage.setItem(key, String(value)); } catch { /* Session only */ }
  notify();
}
export function hideFish() { setHidden(true); }

export function useFishVisibility() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    function update() { setVisible(!dismissed); }
    function restore() {
      try { dismissed = localStorage.getItem(key) === 'true'; } catch { /* Session only */ }
      notify();
    }
    mounted = true;
    window.addEventListener(key, update);
    window.addEventListener('storage', restore);
    restore();
    return () => {
      window.removeEventListener(key, update);
      window.removeEventListener('storage', restore);
      mounted = false;
      notify();
    };
  }, []);
  return visible;
}

export function RecallFish({ onRecall }: { onRecall?: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    function update() { setShow(mounted && dismissed); }
    update();
    window.addEventListener(key, update);
    return () => window.removeEventListener(key, update);
  }, []);
  if (!show) return null;
  return <button type="button" onClick={() => { setHidden(false); onRecall?.(); }}
    className="whitespace-nowrap rounded-full bg-indigo-100 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-900 dark:text-indigo-100">
    召回大肥鱼
  </button>;
}
