
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { scan, localFile } from './image-scan.mjs'
import { BLOG, download, inspect, probe, sha, transfer, upload, verifyCopy } from './image-net.mjs'

export const readJSON = (file, fallback) => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback
export function save(file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive:true })
  const temp = file + '.' + randomUUID()
  try {
    fs.writeFileSync(temp, Buffer.isBuffer(contents) ? contents : JSON.stringify(contents, null, 2) + '\n')
    // Windows readers can briefly lock the destination. Keep the previous file intact.
    for (let attempt = 0; ; attempt++) {
      try {
        fs.renameSync(temp, file)
        return
      } catch (error) {
        if (attempt >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) throw error
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * 2 ** attempt)
      }
    }
  } finally {
    fs.rmSync(temp, { force: true })
  }
}

export async function sync({ root, cache, provider, seed, prior, online = false, publishing = false, allowUpload = true,
  notify = () => {}, net = { download, upload } }) {
  const refs = await scan(root)
  if (!['imgli','vercel','lsky'].includes(provider)) throw Error('未知图床')
  const statePath = path.join(cache,'state.json')
  const state = readJSON(statePath, { originals:{}, copies:{} })
  state.hashes ||= {}
  state.pending ||= {}
  const repair = readJSON(path.join(cache,'repair.json'), {})
  const items = Object.create(null)
  const results = []
  const verified = new Map()
  notify({ type:'scan', refs })
  for (const { src, pages } of refs) {
    const result = { src, pages, status:'failed' }
    try {
      const file = localFile(root, src)
      const previous = prior?.items?.[src]
      const entry = seed?.items?.[src] || previous
      const cachedHash = repair[src] || entry?.hash || state.originals[src]
      let image
      const original = hash => {
        if (!/^[a-f0-9]{64}$/.test(hash)) throw Error('图片摘要无效')
        return path.join(cache, 'originals', hash)
      }
      if (file && fs.existsSync(file)) image = await inspect(fs.readFileSync(file))
      else if (cachedHash && fs.existsSync(original(cachedHash))) {
        image = await inspect(fs.readFileSync(original(cachedHash)))
        if (image.hash !== cachedHash) throw Error('本地缓存损坏')
      }
      let hash = image?.hash || cachedHash
      const links = () => ({
        ...state.copies[hash],
        ...(previous?.hash === hash && previous?.urls),
        ...(entry?.hash === hash && entry?.urls)
      })
      let url = links()[provider]
      const hashes = {
        ...state.hashes[hash],
        ...(previous?.hash === hash && previous?.hashes),
        ...(entry?.hash === hash && entry?.hashes)
      }
      let checked = verified.get(hash)
      if (provider !== 'vercel' && url && !checked) {
        try {
          const copy = await net.download(url)
          if (copy.hash !== (hashes[provider] || hash)) throw Error('已上传图片摘要不匹配')
          if (copy.hash === hash) image ||= copy
          checked = url
        } catch (e) {
          if (!/^HTTP (404|410)$/.test(e.message)) throw e
          url = undefined
        }
      }
      if (!image && !checked) {
        const backup = links().vercel && localFile(root, links().vercel)
        if (backup && fs.existsSync(backup)) {
          const local = await inspect(fs.readFileSync(backup))
          if (local.hash === hash) image = local
        }
        const candidates = [!file && src, ...Object.entries(links()).filter(([k]) => k !== provider && k !== 'vercel').map(([,v]) => v)]
        let failure
        for (const candidate of candidates.filter(Boolean)) {
          if (image) break
          try {
            const candidateImage = await net.download(candidate)
            if (hash && candidateImage.hash !== hash) throw Error('原图已变化，请手动补图')
            image = candidateImage
            break
          } catch (err) { failure = err }
        }
        if (!image) throw failure || Error('缺少站内原图')
      }
      if (image) {
        hash = image.hash
        state.originals[src] = hash
        if (!fs.existsSync(original(hash))) save(original(hash), image.bytes)
        save(statePath, state)
      }
      result.hash = hash
      const urls = links()
      checked ||= verified.get(hash)
      if (provider === 'vercel') {
        const ephemeral = publishing && src.startsWith('/uploads/editor/')
        url = file && !ephemeral && fs.existsSync(file) && src.startsWith('/') ? src : '/uploads/mirrors/' + hash + '.' + image.ext
        const staged = localFile(root, url)
        if (!fs.existsSync(staged)) save(staged, image.bytes)
        if (sha(fs.readFileSync(staged)) !== hash) throw Error('站内副本不一致')
        result.status = online ? 'staged' : 'verified'
      } else if (checked) {
        url = checked
        result.status = 'reused'
      } else {
        if (!allowUpload) throw Error('当前构建无上传权限，缺少已验证副本')
        const pendingKey = provider + ':' + hash
        url = state.pending[pendingKey] || await net.upload(provider, image)
        state.pending[pendingKey] = url
        save(statePath, state)
        let read
        try {
          read = await net.download(url)
          result.pixelDifference = await verifyCopy(image, read)
        } catch (error) {
          if (read || /^HTTP (404|410)$/.test(error.message)) {
            delete state.pending[pendingKey]
            save(statePath, state)
          }
          throw error
        }
        hashes[provider] = read.hash
        delete state.pending[pendingKey]
        result.status = 'uploaded'
      }
      if (provider !== 'vercel') verified.set(hash, url)
      urls[provider] = url
      state.copies[hash] = urls
      state.hashes[hash] = { ...state.hashes[hash], ...hashes }
      save(statePath, state)
      items[src] = { hash, urls, hashes:state.hashes[hash] }
    } catch (e) {
      result.status = 'failed'
      result.error = e.message.replace(/https?:\/\/\S+/g,'[地址]').slice(0,180)
    }
    results.push(result)
    notify({ type:'progress', result })
  }
  return { success:results.every(r => r.status !== 'failed'), items, results }
}

export async function latest() {
  try {
    const json = JSON.parse(await transfer(BLOG + '/image-mirrors.json', { limit: 4 * 1024 * 1024, redirects:0 }))
    if (json.items && Array.isArray(json.order)) return json
  } catch { /* Initial installation, rollback or unavailable production cache. */ }
}

export function publicManifest(order, items, root) {
  return { order, items: Object.fromEntries(Object.entries(items).map(([src, {hash, urls, hashes = {}}]) => {
    const enabled = order.filter(id => {
      const url = urls[id]
      if (!url) return false
      if (id !== 'vercel') return /^https:\/\//.test(url)
      const file = localFile(root, url)
      return file && fs.existsSync(file) && sha(fs.readFileSync(file)) === hash
    })
    return [src, { hash, urls:Object.fromEntries(enabled.map(id => [id, urls[id]])),
      hashes:Object.fromEntries(enabled.map(id => [id, hashes[id] || hash])) }]
  })) }
}

// Rebuild the secondary copy from verified originals. Never claim coverage
// for a local editor file that is absent from the published Git tree.
export async function publishImages(options) {
  const data = await sync(options)
  const order = options.order || options.seed.order
  data.pendingBackups = []
  if (data.success && options.provider === 'imgli' && order.includes('vercel')) {
    try {
      const backup = await sync({ ...options, notify:undefined, provider:'vercel',
        seed:data, allowUpload:false, publishing:true })
      for (const [src,item] of Object.entries(backup.items)) data.items[src].urls.vercel = item.urls.vercel
    } catch {
      // The validated manifest below is authoritative even after a partial write.
    }
  }
  data.manifest = publicManifest(order, data.items, options.root)
  if (options.provider === 'imgli' && order.includes('vercel')) {
    data.pendingBackups = data.results.filter(row => row.status !== 'failed' &&
      !data.manifest.items[row.src]?.urls.vercel).map(({src,pages}) => ({src,pages,status:'pending'}))
  }
  return data
}

async function build() {
  const root = process.cwd()
  const seed = readJSON(path.join(root,'data/picbed.json'))
  const provider = seed.order[0]
  const onCloud = !!process.env.VERCEL
  const production = onCloud && process.env.VERCEL_ENV === 'production'
  const canUpload = production && process.env.BLOG_UPLOAD_REPO &&
    process.env.BLOG_UPLOAD_REPO === [process.env.VERCEL_GIT_REPO_OWNER, process.env.VERCEL_GIT_REPO_SLUG].join('/') &&
    (process.env.BLOG_UPLOAD_BRANCH || 'main') === process.env.VERCEL_GIT_COMMIT_REF
  if (!provider) throw Error('尚未完成首选图床迁移，拒绝上线')
  // Reusing verified public images needs no write access. upload() checks credentials on demand.
  const cache = path.join(root, '.picbed-cache')
  const prior = onCloud && BLOG ? await latest() : undefined
  const data = await publishImages({ root, provider, cache, seed, prior, allowUpload: !onCloud || Boolean(canUpload) })
  if (!data.success) {
    const failed = data.results.filter(r => r.status === 'failed')
    for (const r of failed) console.error('图片验证失败', r.pages.join(', '), r.error)
    throw Error('首选图床缺少 ' + failed.length + ' 张可用图片，已中止构建')
  }
  const manifest = data.manifest
  for (const row of data.pendingBackups) console.warn('⚠ 待补站内备份', row.pages.join(', '))
  if (production) manifest.version = process.env.VERCEL_GIT_COMMIT_SHA
  save(path.join(root, 'public/image-mirrors.json'), manifest)
  console.log('图片检查完成 ·', provider || '本地预览，等待首次迁移', Object.keys(data.items).length)
}

async function cli() {
  if (process.argv[2] === 'build') return build()
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  const args = JSON.parse(Buffer.concat(chunks))
  const emit = obj => console.log(JSON.stringify(obj))
  let data
  if (args.action === 'scan') data = { refs:await scan(args.root) }
  else if (args.action === 'test') data = await probe(args.provider)
  else if (args.action === 'inspect') {
    const { hash, ext } = await inspect(fs.readFileSync(args.file))
    data = { hash, ext }
  } else if (args.action === 'upload') {
    const image = await inspect(fs.readFileSync(args.file))
    const url = await upload(args.provider, image)
    const copy = await download(url)
    await verifyCopy(image, copy)
    const file = path.join(args.cache, 'state.json')
    const state = readJSON(file, { originals:{}, copies:{} })
    state.hashes ||= {}
    state.originals[url] = image.hash
    state.copies[image.hash] = { ...state.copies[image.hash], [args.provider]:url }
    state.hashes[image.hash] = { ...state.hashes[image.hash], [args.provider]:copy.hash }
    save(file, state)
    data = { url, hash:image.hash }
  } else if (args.action === 'publish') data = await publishImages(args)
  else if (args.action === 'sync') {
    data = await sync({ ...args, notify:emit })
    data.manifest = publicManifest(args.order, data.items, args.root)
  } else throw Error('未知操作')
  emit({type:'done', data})
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  cli().catch(e => {
    console.error(e.message.replace(/https?:\/\/\S+/g,'[地址]').slice(0,200))
    process.exitCode = 1
  })
}
