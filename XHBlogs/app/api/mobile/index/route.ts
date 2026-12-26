import { imageUrl } from '@/lib/imageUrls'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import matter from 'gray-matter'
import { isPublished } from '@/lib/contentIndex'

export const dynamic = 'force-static'

function text(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function scan(folder: string, type: string) {
  const dir = folder === 'posts' ? path.join(process.cwd(), 'posts')
    : folder === 'chatters' ? path.join(process.cwd(), 'chatters')
    : folder === 'moments' ? path.join(process.cwd(), 'moments')
    : path.join(process.cwd(), 'posts', 'moments')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(file => file.isFile() && !file.name.startsWith('.') && file.name.endsWith('.md'))
    .flatMap(file => {
      let bytes: Buffer
      let parsed
      try {
        bytes = fs.readFileSync(path.join(dir, file.name))
        parsed = matter(bytes.toString('utf8'))
      } catch {
        console.warn('移动索引无法读取内容，已跳过', folder, file.name)
        return []
      }
      const { data, content } = parsed
      if (!isPublished(data)) return []
      const id = file.name.slice(0, -3)
      const moment = type === 'moments'
      const slug = encodeURIComponent(id)
      const raw = data.date instanceof Date ? data.date.toISOString() : text(data.date)
      const date = /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d$/.test(raw)
        ? raw.replace(' ', 'T') + '+08:00' : raw
      const cover = text(moment ? data.images?.[0] : data.cover)
      return [{
        id, type, title: moment ? text(data.location) || '说说' : text(data.title) || id,
        summary: (text(data.description) || content.replace(/<[^>]*>/g, '').trim()).slice(0, 160),
        date: Number.isFinite(Date.parse(date)) ? new Date(date).toISOString() : '1970-01-01T00:00:00Z',
        tags: Array.isArray(data.tags) ? data.tags.filter((v: unknown) => typeof v === 'string') : [],
        cover: /^(https:\/\/|\/(?!\/))/.test(cover) ? imageUrl(cover) : '',
        url: moment ? '/moments#' + slug : (type === 'posts' ? '/posts/' : '/chatter/') + slug,
        digest: createHash('sha256').update(bytes).digest('hex')
      }]
    })
}

export function GET() {
  const rows = [...scan('posts', 'posts'), ...scan('chatters', 'chatters'),
    ...scan('posts/moments', 'moments'), ...scan('moments', 'moments')]
  const items = [...new Map(rows.map(row => [row.type + '/' + row.id, row])).values()]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  const version = process.env.VERCEL_GIT_COMMIT_SHA || createHash('sha256').update(JSON.stringify(items)).digest('hex')
  return Response.json({ version, items })
}
