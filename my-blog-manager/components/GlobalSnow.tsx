"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  try {
    if (localStorage.getItem('winter-mode') === 'true') document.body.classList.add('winter-mode');
  } catch { /* Private browsing may disable storage. The body class still works. */ }
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { attributeFilter: ['class'] });
  return () => observer.disconnect();
}

const winterEnabled = () => document.body.classList.contains('winter-mode');
const serverSnapshot = () => false;

function createSnow() {
  const types = ["❄", "❅", "❆"];
  return Array.from({ length: 40 }, () => ({
      char: types[Math.floor(Math.random() * types.length)],
      size: Math.random() * 15 + 10,
      left: Math.random() * 100,
      duration: Math.random() * 6 + 4,
      delay: Math.random() * 5,
      opacity: Math.random() * 0.5 + 0.3,
  }));
}

const snowParticles = createSnow();

export default function GlobalSnow() {
  const isWinter = useSyncExternalStore(subscribe, winterEnabled, serverSnapshot);
  if (!isWinter) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[190] overflow-hidden">
      {/* 1. 全局冷色调滤镜 */}
      <div className="absolute inset-0 bg-blue-500/5 dark:bg-blue-900/10 mix-blend-overlay transition-opacity duration-1000" />

      {/* 2. 真正的雪花粒子 */}
      {snowParticles.map((p, i) => (
        <div
          key={i}
          className="absolute text-white select-none pointer-events-none"
          style={{
            fontSize: p.size,
            left: `${p.left}vw`,
            top: "-20px",
            opacity: p.opacity,
            animation: `snowDrop ${p.duration}s linear ${p.delay}s infinite`,
            filter: "drop-shadow(0 0 2px rgba(255,255,255,0.8))",
          }}
        >
          {p.char}
        </div>
      ))}

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes snowDrop {
          0% { transform: translateY(0) rotate(0deg); }
          100% { transform: translateY(105vh) rotate(360deg); }
        }
      `}} />
    </div>
  );
}