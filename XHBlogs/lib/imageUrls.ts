import manifest from '../public/image-mirrors.json'

type Mirror = { urls: Record<string, string> }
const entries = manifest.items as Record<string, Mirror>
const order: string[] = manifest.order
const next = new Map<string, string>()
export const unavailable = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="100%" height="100%" fill="#edf2f7"/><text fill="#64748b" x="50%" y="52%" font-size="15" text-anchor="middle">图片暂不可用</text></svg>'
)
for (const { urls } of Object.values(entries)) {
  const copies = [...new Set(order.map(id => urls[id]).filter(Boolean))]
  copies.forEach((url, i) => next.set(url, copies[i + 1] || unavailable))
}

export function imageUrl(src: string): string {
  return entries[src]?.urls?.[order[0]] || src
}
export const fallbackUrl = (url: string) => next.get(url)
