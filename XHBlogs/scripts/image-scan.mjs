
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import matter from 'gray-matter'
import { renderMarkdown } from '../lib/renderMarkdown.mjs'
import { BLOG } from './image-net.mjs'

// Parse data exports as literals. Never execute code from a remote Git snapshot.
function literals(root, name, variable) {
  const file = path.join(root, name)
  if (!fs.existsSync(file)) return []
  const ast = ts.createSourceFile(name, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest)
  function read(node) {
    if (ts.isStringLiteralLike(node)) return node.text
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(read)
    if (ts.isObjectLiteralExpression(node)) return Object.fromEntries(node.properties.map(p => {
      if (!ts.isPropertyAssignment(p) || !p.name.text) throw Error(name + ' 中含无法扫描的属性')
      return [p.name.text, read(p.initializer)]
    }))
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) return read(node.expression)
    if (ts.isNumericLiteral(node) || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.kind)) return null
    throw Error(name + ' 中含动态表达式，请改用静态配置')
  }
  for (const statement of ast.statements) if (ts.isVariableStatement(statement)) {
    for (const d of statement.declarationList.declarations) if (d.name.text === variable) return read(d.initializer)
  }
  throw Error(name + ' 无法解析 ' + variable)
}

export function localFile(root, source) {
  for (const origin of [BLOG].filter(Boolean)) {
    if (source.startsWith(origin + '/')) { source = source.slice(origin.length); break }
  }
  if (/^https?:\/\//i.test(source)) return null
  const name = decodeURIComponent(source.split(/[?#]/)[0]).replace(/^\/|^\.\//, '')
  if (!name || /[\\:\0]/.test(name) || name.split('/').some(v => !v || v.startsWith('.'))) throw Error('非法站内路径')
  const file = path.join(root, 'public', name)
  if (fs.existsSync(file) && !fs.realpathSync(file).startsWith(fs.realpathSync(root) + path.sep + 'public' + path.sep))
    throw Error('拒绝越界资源')
  return file
}

export async function scan(root) {
  const sources = new Map()
  const add = (src, page) => {
    if (typeof src !== 'string' || !src.trim() || src === '/images/briefing-default.svg') return
    if (!sources.has(src)) sources.set(src, new Set())
    sources.get(src).add(page)
  }
  const c = literals(root, 'siteConfig.ts', 'siteConfig')
  for (const key of ['avatarUrl','faviconUrl','defaultPostCover','photoWallImage','bgImage'])
    add(c[key], 'siteConfig.ts · ' + key)
  for (const src of c.bgImages || []) add(src, 'siteConfig.ts · 壁纸')
  for (const group of c.bgGroups || []) for (const src of group.images || []) add(src, '壁纸组 · ' + group.name)
  for (const album of literals(root, 'data/albums.ts','albums')) {
    add(album.cover, '相册 · ' + album.title)
    for (const photo of album.photos) add(photo.url, '相册 · ' + album.title)
  }
  for (const f of literals(root, 'data/friends.ts','friendsData')) add(f.avatar, '友链 · ' + f.name)
  for (const p of literals(root, 'data/projects.ts','projectsData')) {
    if (/^(https?:\/\/|\/)/.test(p.icon)) add(p.icon, '项目 · ' + p.name)
    add(p.cover, '项目 · ' + p.name)
  }
  const covers = path.join(root, 'data/dailyBriefingCovers.json')
  if (fs.existsSync(covers)) for (const [date, cover] of Object.entries(JSON.parse(fs.readFileSync(covers)).covers || {}))
    add(cover.src, '每日选刊 · ' + date)
  const files = ['app/about/about.md']
  for (const dir of ['posts','chatters','moments','posts/moments']) {
    const folder = path.join(root, dir)
    if (fs.existsSync(folder)) for (const f of fs.readdirSync(folder, { withFileTypes:true })) {
      if (f.isFile() && /^[^.].*\.md$/.test(f.name)) files.push(dir + '/' + f.name)
    }
  }
  for (const name of files.sort()) {
    const file = path.join(root, name)
    if (!fs.existsSync(file)) continue
    const raw = fs.readFileSync(file,'utf8')
    const first = raw.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0]
    if (first.startsWith('---') && !/^---\s*(?:yaml)?\s*$/i.test(first)) throw Error('仅支持 YAML 文章头 · ' + name)
    const { data, content } = matter(raw)
    if (data.draft || data.private || data.hidden || data.published === false) continue
    add(data.cover, name)
    if (Array.isArray(data.images)) for (const img of data.images) add(img, name)
    await renderMarkdown(content, src => { add(src, name); return src })
  }
  return [...sources].map(([src, pages]) => ({ src, pages:[...pages] }))
}
