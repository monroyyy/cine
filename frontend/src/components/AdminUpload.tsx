import { useRef, useState } from 'react'
import { getJellyfinSession } from '../api/jellyfin'
import type { MediaType } from '../types'

function guessMeta(filename: string) {
  const base = filename.replace(/\.[^.]+$/, '')
  const m = base.match(/^(.*?)[.\s_-]*\(?(19\d{2}|20\d{2})\)?/)
  if (m) {
    return {
      title: m[1].replace(/[._]+/g, ' ').trim() || base,
      year: Number(m[2]),
    }
  }
  return { title: base.replace(/[._]+/g, ' ').trim(), year: new Date().getFullYear() }
}

function fmtMb(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function AdminUpload({ onUploaded }: { onUploaded: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [type, setType] = useState<MediaType>('movie')
  const [title, setTitle] = useState('')
  const [year, setYear] = useState(new Date().getFullYear())
  const [season, setSeason] = useState(1)
  const [episode, setEpisode] = useState(1)
  const [drag, setDrag] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [loaded, setLoaded] = useState(0)
  const [err, setErr] = useState('')
  const [done, setDone] = useState<{ path: string; refreshed: boolean } | null>(null)
  const xhrRef = useRef<XMLHttpRequest | null>(null)

  const pick = (f: File | undefined) => {
    if (!f) return
    setFile(f)
    setDone(null)
    setErr('')
    const g = guessMeta(f.name)
    setTitle(g.title)
    setYear(g.year)
  }

  const start = (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) return
    setErr('')
    setDone(null)
    setProgress(0)
    setLoaded(0)

    const qs = new URLSearchParams({
      type,
      title: title.trim() || 'Sin titulo',
      year: String(year || ''),
      filename: file.name,
      ...(type === 'show' ? { season: String(season), episode: String(episode) } : {}),
    })

    const xhr = new XMLHttpRequest()
    xhrRef.current = xhr
    xhr.open('PUT', `/upload?${qs.toString()}`)
    const token = getJellyfinSession()?.token
    if (token) xhr.setRequestHeader('X-Jellyfin-Token', token)

    xhr.upload.onprogress = (ev) => {
      if (!ev.lengthComputable) return
      setLoaded(ev.loaded)
      setProgress(Math.round((ev.loaded / ev.total) * 100))
    }

    xhr.onload = () => {
      setProgress(null)
      xhrRef.current = null
      try {
        const res = JSON.parse(xhr.responseText || '{}')
        if (xhr.status >= 200 && xhr.status < 300 && res.ok) {
          setDone({ path: res.path, refreshed: Boolean(res.refreshed) })
          setFile(null)
          onUploaded()
        } else {
          setErr(res.error ?? `Error al subir (${xhr.status})`)
        }
      } catch {
        setErr(`Respuesta inesperada del servidor (${xhr.status})`)
      }
    }

    xhr.onerror = () => {
      setProgress(null)
      xhrRef.current = null
      setErr('No se pudo conectar con el servicio de subida (/upload). ¿Está corriendo el contenedor uploader?')
    }

    xhr.onabort = () => {
      setProgress(null)
      xhrRef.current = null
      setErr('Subida cancelada')
    }

    xhr.send(file)
  }

  const field =
    'mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2 text-sm outline-none focus:border-white/35'

  return (
    <form onSubmit={start} className="mt-6 space-y-5">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          pick(e.dataTransfer.files?.[0])
        }}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
          drag ? 'border-white bg-white/10' : 'border-white/15 bg-white/[0.03] hover:border-white/30'
        }`}
      >
        <div className="text-3xl">🎬</div>
        <p className="mt-2 text-sm font-semibold">
          {file ? file.name : 'Arrastra aquí una película, episodio o subtítulo (.mp4, .mkv, .srt)'}
        </p>
        <p className="mt-1 text-xs text-white/50">
          {file ? fmtMb(file.size) : 'Recomendado: H.264 + AAC en .mp4 para reproducción directa sin lag'}
        </p>
        <label className="mt-4 cursor-pointer rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-white/90">
          Elegir archivo
          <input
            type="file"
            accept=".mp4,.mkv,.webm,.mov,.avi,.srt,.vtt"
            className="hidden"
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </label>
      </div>

      <div className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur sm:grid-cols-2">
        <div className="sm:col-span-2 flex gap-2">
          {(
            [
              ['movie', 'Película'],
              ['show', 'Serie (episodio)'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setType(k)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                type === k ? 'bg-white text-black' : 'bg-white/5 text-white/70 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="block text-xs text-white/60">
          Título (para carpeta y TMDB)
          <input value={title} onChange={(e) => setTitle(e.target.value)} required className={field} />
        </label>

        <label className="block text-xs text-white/60">
          Año
          <input
            type="number"
            min={1900}
            max={2100}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className={field}
          />
        </label>

        {type === 'show' && (
          <>
            <label className="block text-xs text-white/60">
              Temporada
              <input
                type="number"
                min={1}
                value={season}
                onChange={(e) => setSeason(Number(e.target.value))}
                className={field}
              />
            </label>
            <label className="block text-xs text-white/60">
              Episodio
              <input
                type="number"
                min={1}
                value={episode}
                onChange={(e) => setEpisode(Number(e.target.value))}
                className={field}
              />
            </label>
          </>
        )}

        <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={!file || progress !== null}
            className="rounded-full bg-white px-6 py-2.5 text-xs font-semibold text-black hover:bg-white/90 disabled:opacity-40"
          >
            {progress !== null ? `Subiendo ${progress}%…` : 'Subir al servidor'}
          </button>
          {progress !== null && (
            <button
              type="button"
              onClick={() => xhrRef.current?.abort()}
              className="rounded-full border border-white/20 px-4 py-2 text-xs hover:bg-white/10"
            >
              Cancelar
            </button>
          )}
        </div>

        {progress !== null && file && (
          <div className="sm:col-span-2 space-y-1.5">
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-white transition-all" style={{ width: `${progress}%` }} />
            </div>
            <div className="text-xs text-white/50">
              {fmtMb(loaded)} de {fmtMb(file.size)} ({progress}%)
            </div>
          </div>
        )}

        {err && <div className="sm:col-span-2 text-xs text-rose-400">{err}</div>}

        {done && (
          <div className="sm:col-span-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            ✓ Guardado en <code className="text-white">{done.path}</code>.{' '}
            {done.refreshed
              ? 'Jellyfin ya está escaneando la biblioteca; aparecerá en unos segundos.'
              : 'Escanea la biblioteca en Jellyfin para que aparezca en el catálogo.'}
          </div>
        )}
      </div>
    </form>
  )
}
