import fs from 'node:fs';
import path from 'node:path';
import { notFound } from 'next/navigation';

// During prerendering Next may supply an encoded segment. Only match actual files.
export function contentSlug(folder: 'posts' | 'chatters', raw: string) {
  const dir = folder === 'posts'
    ? path.join(process.cwd(), 'posts')
    : path.join(process.cwd(), 'chatters');
  if (!fs.existsSync(dir)) return notFound();
  const files = new Set(fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile()).map(entry => entry.name));
  function exists(name: string) {
    return name && !name.startsWith('.') && !/[\\/:\x00]/.test(name) && files.has(name + '.md');
  }
  if (exists(raw)) return raw;
  let decoded: string;
  try { decoded = decodeURIComponent(raw); } catch { return notFound(); }
  return exists(decoded) ? decoded : notFound();
}
