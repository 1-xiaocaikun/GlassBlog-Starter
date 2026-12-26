
import https from 'node:https'
import { lookup } from 'node:dns/promises'
import { BlockList, isIP } from 'node:net'
import { createHash, randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import sharp from 'sharp'

export const BLOG = (process.env.BLOG_PUBLIC_URL || '').replace(/\/$/, '')
export const sha = bytes => createHash('sha256').update(bytes).digest('hex')
export const MAX_SIZE = 20 * 1024 * 1024
const blocked = new BlockList()
const connections = new https.Agent({ keepAlive:true, maxSockets:4, maxFreeSockets:2, timeout:15000 })
for (const cidr of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8',
  '169.254.0.0/16','172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24',
  '192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3']) {
  const [address, prefix] = cidr.split('/')
  blocked.addSubnet(address, Number(prefix))
}

export function publicURL(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      url.hostname.startsWith('[') || !url.hostname.includes('.') ||
      (isIP(url.hostname) && blocked.check(url.hostname))) throw Error('只支持公网 HTTPS 图片')
  return url
}

// Pin the checked address to the TLS connection, including every redirect.
async function request(url, options) {
  const addresses = await lookup(url.hostname, { family: 4, all: true })
  if (!addresses.length || addresses.some(a => blocked.check(a.address))) throw Error('拒绝非公网地址')
  const { body, headers, limit } = options
  return new Promise((resolve, reject) => {
    const req = https.request(url, {
      agent: connections, family: 4, lookup: (_host, _opts, cb) => cb(null, addresses[options.attempt % addresses.length].address, 4),
      signal: AbortSignal.timeout(body ? 45000 : 20000),
      method: body ? 'POST' : 'GET', headers: {
        'User-Agent': 'GlassBlog-ImageSync/1.0', ...headers
      }
    }, res => {
      const chunks = []
      let size = 0
      res.on('error', reject)
      res.on('data', chunk => {
        size += chunk.length
        if (size > limit) res.destroy(Error('响应超过大小限制'))
        else chunks.push(chunk)
      })
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, bytes: Buffer.concat(chunks) }))
    })
    req.on('error', reject)
    req.end(body)
  })
}

export async function transfer(value, { headers = {}, body, limit = MAX_SIZE, redirects = 3 } = {}) {
  let url = publicURL(value)
  for (let attempt = 0; ; attempt++) {
    let res
    try {
      res = await request(url, { headers, body, limit, attempt })
    } catch (err) {
      if (!body && attempt < 2 && ['ECONNRESET','ETIMEDOUT','ABORT_ERR','EAI_AGAIN'].includes(err.code)) {
        await sleep(500 * (attempt + 1))
        continue
      }
      throw Error(err.code || '请求失败或响应过大')
    }
    if (res.status >= 200 && res.status < 300) return res.bytes
    if (!body && attempt < 2 && [502,503,504].includes(res.status)) {
      await sleep(1000 * (attempt + 1))
      continue
    }
    if (!body && redirects-- > 0 && [301,302,303,307,308].includes(res.status) && res.headers.location) {
      url = publicURL(new URL(res.headers.location, url))
      continue
    }
    if (res.status === 429 && attempt === 0) {
      const raw = res.headers['retry-after'] || '3'
      const seconds = /^\d+$/.test(raw) ? Number(raw) : (Date.parse(raw) - Date.now()) / 1000
      if (seconds >= 0 && seconds <= 30) { await sleep(seconds * 1000); continue }
    }
    throw Error('HTTP ' + res.status)
  }
}

export async function inspect(bytes) {
  if (!bytes.length || bytes.length > MAX_SIZE) throw Error('空文件或超过 20 MiB')
  if (bytes.subarray(0, 180).toString().match(/<(!doctype|html|script|head)/i)) throw Error('收到网页或访问验证页')
  try {
    const image = sharp(bytes, { limitInputPixels: 60000000, failOn: 'error' })
    const { format, width, height } = await image.metadata()
    const ext = {jpeg:'jpg',png:'png',gif:'gif',webp:'webp',avif:'avif',heif:'avif'}[format]
    if (!ext || !width || !height) throw Error()
    await image.resize(1, 1).raw().toBuffer()
    return { bytes, hash: sha(bytes), ext, width, height }
  } catch { throw Error('无法解码为支持的图片') }
}

export async function download(url) {
  return inspect(await transfer(url, { headers: { ...(BLOG ? {Referer: BLOG + '/'} : {}), Accept: 'image/*' } }))
}

// A host can re-encode a JPEG or remove metadata. Keep both hashes and
// compare decoded pixels before accepting a different representation.
export async function verifyCopy(original, copy) {
  if (original.hash === copy.hash) return 0
  if (original.width !== copy.width || original.height !== copy.height)
    throw Error('图床返回的图片尺寸不符')
  const [a, b] = await Promise.all([original, copy].map(i =>
    sharp(i.bytes).rotate().resize(128, 128, { fit: 'fill' }).ensureAlpha().raw().toBuffer()))
  let sum = 0, large = 0
  for (let i = 0; i < a.length; i++) {
    const delta = Math.abs(a[i] - b[i])
    sum += delta
    if (delta > 45) large++
  }
  const mean = sum / a.length
  if (mean > 8 || large > a.length * 0.04) throw Error('图床副本像素差异较大，请检查压缩或水印')
  return Number(mean.toFixed(3))
}

export function credentials(provider) {
  const imgli = provider === 'imgli'
  if (!imgli && provider !== 'lsky') throw Error('未知图床')
  const base = imgli ? 'https://img.li' : process.env.LSKY_URL
  const token = (process.env[imgli ? 'IMGLI_TOKEN' : 'LSKY_TOKEN'] || '').replace(/^Bearer\s+/i,'').trim()
  if (!token || !base) throw Error('未配置 ' + provider + ' 上传凭据')
  return { base: publicURL(base).origin, token }
}

export async function upload(provider, image) {
  const { base, token } = credentials(provider)
  const boundary = 'blog-' + randomUUID()
  const mime = image.ext === 'jpg' ? 'jpeg' : image.ext
  const body = Buffer.concat([
    Buffer.from((provider === 'imgli' ? '--' + boundary + '\r\nContent-Disposition: form-data; name="visibility"\r\n\r\npublic\r\n' : '') +
      '--' + boundary + '\r\nContent-Disposition: form-data; name="file"; filename="' + image.hash + '.' + image.ext +
      '"\r\nContent-Type: image/' + mime + '\r\n\r\n'),
    image.bytes, Buffer.from('\r\n--' + boundary + '--\r\n')
  ])
  const response = await transfer(base + '/api/v1/upload', { body, limit: 512 * 1024,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json',
      'Content-Type': 'multipart/form-data; boundary=' + boundary, 'Content-Length': body.length } })
  let result
  try { result = JSON.parse(response) } catch { throw Error('上传接口未返回 JSON') }
  const data = result.data
  if (result.status === false || result.success === false || !data?.links?.url) throw Error('图床未返回图片直链')
  if (data.expires_at || Number(data.max_views) > 0) throw Error('图床强制过期或限制访问次数')
  const url = publicURL(data.links.url)
  if (url.href.includes(token) || [...url.searchParams.keys()].some(k => /^(token|authorization|delete|password|signature|expires|x-amz-signature)$/i.test(k)))
    throw Error('拒绝临时或包含敏感参数的直链')
  return url.href
}

export async function probe(provider) {
  const image = await inspect(await sharp({ create: { width: 32, height: 32, channels: 3, background: '#268578' } }).png().toBuffer())
  const url = await upload(provider, image)
  const read = await download(url)
  if (read.width !== image.width || read.height !== image.height) throw Error('测试图尺寸不符')
  return { success: true, message: '试传成功，博客来源可读取' }
}
