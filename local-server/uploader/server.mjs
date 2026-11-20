import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'

const PORT = Number(process.env.PORT ?? 3001)
const MEDIA_DIR = process.env.MEDIA_DIR ?? '/media'
const JELLYFIN_URL = process.env.JELLYFIN_URL ?? 'http://jellyfin:8096'
const ALLOWED_EXT = new Set(['.mp4', '.mkv', '.webm', '.mov', '.avi', '.srt', '.vtt'])

function clean(s, fallback = 'Sin titulo') {
  const out = String(s ?? '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\.\.+/g, '')
    .trim()
  return out || fallback
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(data))
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)

  if (req.method === 'GET' && url.pathname === '/health') {
    return json(res, 200, { ok: true })
  }

  if (req.method !== 'PUT' || url.pathname !== '/upload') {
    return json(res, 404, { error: 'Ruta no encontrada' })
  }

  const type = url.searchParams.get('type') === 'show' ? 'show' : 'movie'
  const title = clean(url.searchParams.get('title'))
  const yearNum = Number(url.searchParams.get('year'))
  const year = yearNum >= 1900 && yearNum <= 2100 ? String(yearNum) : ''
  const rawName = url.searchParams.get('filename') ?? 'video.mp4'
  const ext = path.extname(rawName).toLowerCase()

  if (!ALLOWED_EXT.has(ext)) {
    return json(res, 400, { error: `Extensión no permitida: ${ext || '(ninguna)'}` })
  }

  const folderName = year ? `${title} (${year})` : title
  let relPath
  if (type === 'show') {
    const s = String(Math.max(1, Number(url.searchParams.get('season')) || 1)).padStart(2, '0')
    const e = String(Math.max(1, Number(url.searchParams.get('episode')) || 1)).padStart(2, '0')
    relPath = path.join('shows', folderName, `Season ${s}`, `${title} - S${s}E${e}${ext}`)
  } else {
    relPath = path.join('movies', folderName, `${folderName}${ext}`)
  }

  const dest = path.resolve(MEDIA_DIR, relPath)
  if (!dest.startsWith(path.resolve(MEDIA_DIR) + path.sep)) {
    return json(res, 400, { error: 'Ruta inválida' })
  }

  await fs.promises.mkdir(path.dirname(dest), { recursive: true })
  const tmp = `${dest}.part`

  try {
    await pipeline(req, fs.createWriteStream(tmp))
    await fs.promises.rename(tmp, dest)
  } catch (err) {
    await fs.promises.unlink(tmp).catch(() => {})
    return json(res, 500, { error: err instanceof Error ? err.message : 'Error al guardar archivo' })
  }

  let refreshed = false
  const token = req.headers['x-jellyfin-token']
  if (typeof token === 'string' && token) {
    try {
      const r = await fetch(`${JELLYFIN_URL}/Library/Refresh`, {
        method: 'POST',
        headers: { Authorization: `MediaBrowser Client="HomeCine", Device="Uploader", DeviceId="uploader", Version="1.0.0", Token="${token}"` },
      })
      refreshed = r.ok
    } catch {
      /* si Jellyfin no responde aún, el archivo ya quedó guardado */
    }
  }

  return json(res, 200, { ok: true, path: relPath.replace(/\\/g, '/'), refreshed })
})

server.requestTimeout = 0
server.listen(PORT, () => console.log(`Uploader escuchando en :${PORT} -> ${MEDIA_DIR}`))
