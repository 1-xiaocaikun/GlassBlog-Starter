import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

type Folder = 'posts' | 'chatters' | 'moments' | 'posts/moments';

export function isPublished(data: Record<string, unknown>) {
  return !data.draft && !data.private && !data.hidden && data.published !== false;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
}

function readEntry(dir: string, name: string) {
  const { data, content } = matter(fs.readFileSync(path.join(dir, name), 'utf8'));
  if (!isPublished(data)) return null;
  const raw = data.date instanceof Date ? data.date.toISOString() : String(data.date || '');
  const date = Number.isFinite(Date.parse(raw)) ? raw : '';
  return {
    slug: name.slice(0, -3), date, content,
    revisionHistory: Array.isArray(data.revisionHistory) ? data.revisionHistory : [],
    title: String(data.title || ''), description: String(data.description || ''),
    cover: String(data.cover || ''), tags: strings(data.tags), mood: String(data.mood || ''),
    location: String(data.location || ''), images: strings(data.images),
  };
}

export function contentIndex(folder: Folder) {
  // Give Next.js a finite list of content roots for standalone file tracing.
  const dir = folder === 'posts' ? path.join(process.cwd(), 'posts')
    : folder === 'chatters' ? path.join(process.cwd(), 'chatters')
    : folder === 'moments' ? path.join(process.cwd(), 'moments')
    : path.join(process.cwd(), 'posts', 'moments');
  const rows: NonNullable<ReturnType<typeof readEntry>>[] = [];
  if (!fs.existsSync(dir)) return rows;
  for (const file of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!file.isFile() || file.name.startsWith('.') || !file.name.endsWith('.md')) continue;
    try {
      const entry = readEntry(dir, file.name);
      if (entry) rows.push(entry);
    } catch {
      console.warn('无法读取内容，已跳过', folder, file.name);
    }
  }
  return rows;
}

export function momentIndex() {
  const entries = [...contentIndex('posts/moments'), ...contentIndex('moments')];
  return Array.from(new Map(entries.map(row => [row.slug, row])).values());
}

export function newestFirst(a: { date: string; slug: string }, b: { date: string; slug: string }) {
  return (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) || b.slug.localeCompare(a.slug);
}
