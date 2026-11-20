import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAsync } from '../hooks'
import {
  IconBack,
  IconCC,
  IconForward10,
  IconFullscreen,
  IconPause,
  IconPip,
  IconPlay,
  IconReplay10,
  IconSettings,
  IconVolume,
} from '../components/PlayerIcons'

const KEY = 'homecine:progress:'

function srtToVtt(srt: string): string {
  return 'WEBVTT\n\n' + srt.replace(/\r+/g, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')
}

function fmt(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const s = Math.floor(sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`
}

/**
 * Reproductor cinematográfico personalizado: direct play con <video>.
 * Atajos: espacio/K pausa · ←/→ ±10 s · ↑/↓ volumen · F pantalla completa · M silencio · Esc volver.
 */
export default function Watch() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const src = api.streamUrl(id)
  const root = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const [playing, setPlaying] = useState(true)
  const [cur, setCur] = useState(0)
  const [dur, setDur] = useState(0)
  const [buf, setBuf] = useState(0)
  const [vol, setVol] = useState(1)
  const [muted, setMuted] = useState(false)
  const [isFull, setIsFull] = useState(false)
  const [rate, setRate] = useState(1)
  const [showGear, setShowGear] = useState(false)
  const [buffering, setBuffering] = useState(true)
  const [hoverBar, setHoverBar] = useState<{ pct: number; time: number } | null>(null)
  const [toast, setToast] = useState('')
  const [hud, setHud] = useState(true)
  const [subUrl, setSubUrl] = useState<string | null>(null)
  const [subOn, setSubOn] = useState(true)
  const [countdown, setCountdown] = useState<number | null>(null)

  const toastTimer = useRef<number>(0)
  const hudTimer = useRef<number>(0)
  const hudRef = useRef<boolean>(true)
  const lastPoke = useRef<number>(0)
  const lastSec = useRef<number>(-1)
  const lastBuf = useRef<number>(-1)
  const lastSaved = useRef<number>(0)
  const hoverRaf = useRef<number>(0)

  const saveProgress = (v: HTMLVideoElement | null) => {
    if (!v || !Number.isFinite(v.currentTime)) return
    localStorage.setItem(KEY + id, String(Math.floor(v.currentTime)))
    if (v.duration > 0) localStorage.setItem('homecine:dur:' + id, String(Math.floor(v.duration)))
  }

  const { data: info } = useAsync(async () => {
    if (api.getWatchInfo) return api.getWatchInfo(id)
    const all = await api.listAll()
    for (const it of all) {
      if (it.id === id) return { label: it.title, sub: `${it.year}`, nextId: undefined as string | undefined }
      if (it.seasons) {
        const flat = it.seasons.flatMap((s) => s.episodes.map((ep) => ({ s: s.number, ep })))
        const idx = flat.findIndex((x) => x.ep.id === id)
        if (idx >= 0) {
          const curEp = flat[idx]
          const next = flat[idx + 1]
          return {
            label: it.title,
            sub: `T${curEp.s} · E${curEp.ep.number} — ${curEp.ep.title}`,
            nextId: next?.ep.id,
          }
        }
      }
    }
    return undefined
  }, [id])

  const say = (m: string) => {
    setToast(m)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 900)
  }

  const pokeHud = () => {
    const now = performance.now()
    if (hudRef.current && now - lastPoke.current < 250) return
    lastPoke.current = now
    if (!hudRef.current) {
      hudRef.current = true
      setHud(true)
    }
    clearTimeout(hudTimer.current)
    hudTimer.current = window.setTimeout(() => {
      hudRef.current = false
      setShowGear(false)
      setHud(false)
    }, 2600)
  }

  const back = () => (history.length > 1 ? nav(-1) : nav('/'))

  const togglePlay = () => {
    const v = video.current
    if (!v) return
    if (v.paused) v.play()
    else v.pause()
  }

  const seekBy = (delta: number) => {
    const v = video.current
    if (!v) return
    v.currentTime = Math.min(v.duration || Infinity, Math.max(0, v.currentTime + delta))
    say(delta > 0 ? `+${delta}s` : `${delta}s`)
  }

  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else root.current?.requestFullscreen()
  }

  const togglePip = async () => {
    const v = video.current
    if (!v || !document.pictureInPictureEnabled) return
    if (document.pictureInPictureElement) await document.exitPictureInPicture()
    else await v.requestPictureInPicture()
  }

  const pctFromClientX = (clientX: number) => {
    const el = bar.current
    if (!el) return 0
    const r = el.getBoundingClientRect()
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width))
  }

  const seekAtClientX = (clientX: number) => {
    const v = video.current
    if (!v || !dur) return
    const p = pctFromClientX(clientX)
    v.currentTime = p * dur
    setCur(v.currentTime)
  }

  useEffect(() => {
    setCountdown(null)
    setBuffering(true)
    pokeHud()
  }, [id])

  useEffect(() => {
    const onFs = () => setIsFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (dragging.current) seekAtClientX(e.clientX)
    }
    const onUp = () => {
      dragging.current = false
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dur])

  useEffect(() => {
    if (countdown === null) return
    if (countdown <= 0 && info?.nextId) {
      nav(`/watch/${info.nextId}`, { replace: true })
      return
    }
    const t = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000)
    return () => clearTimeout(t)
  }, [countdown, info?.nextId, nav])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const v = video.current
      if (!v || e.ctrlKey || e.metaKey || e.altKey) return
      pokeHud()
      const k = e.key.toLowerCase()
      if (k === ' ' || k === 'k') {
        e.preventDefault()
        togglePlay()
      } else if (k === 'arrowright' || k === 'l') {
        e.preventDefault()
        seekBy(10)
      } else if (k === 'arrowleft' || k === 'j') {
        e.preventDefault()
        seekBy(-10)
      } else if (k === 'arrowup' || k === 'arrowdown') {
        e.preventDefault()
        const nv = Math.min(1, Math.max(0, v.volume + (k === 'arrowup' ? 0.1 : -0.1)))
        v.volume = nv
        v.muted = nv === 0
        say(`${Math.round(nv * 100)}%`)
      } else if (k === 'm') {
        v.muted = !v.muted
        say(v.muted ? 'Silenciado' : 'Sonido')
      } else if (k === 'f') {
        toggleFull()
      } else if (k === 'escape' && !document.fullscreenElement) {
        back()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => { saveProgress(video.current) }, [id])
  useEffect(() => () => { if (subUrl) URL.revokeObjectURL(subUrl) }, [subUrl])

  useEffect(() => {
    const v = video.current
    if (!v || !v.textTracks.length) return
    v.textTracks[0].mode = subOn ? 'showing' : 'hidden'
  }, [subOn, subUrl])

  const pct = dur > 0 ? (cur / dur) * 100 : 0
  const bufPct = dur > 0 ? (buf / dur) * 100 : 0
  const showHud = hud || !playing || showGear

  return (
    <div
      ref={root}
      className={`fixed inset-0 z-[60] select-none bg-black ${showHud ? 'cursor-default' : 'cursor-none'}`}
      onMouseMove={pokeHud}
      onTouchStart={pokeHud}
    >
      {/* Barra superior */}
      <div
        className={`absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-4 bg-gradient-to-b from-black/85 via-black/40 to-transparent px-4 pb-10 pt-4 transition-opacity duration-300 sm:px-6 ${
          showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <button
            aria-label="Volver"
            onClick={back}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/10 backdrop-blur-md transition hover:scale-105 hover:bg-white/20"
          >
            <IconBack className="h-5 w-5" />
          </button>
          {info && (
            <div>
              <div className="text-sm font-bold tracking-tight sm:text-lg">{info.label}</div>
              <div className="text-xs text-white/60">{info.sub}</div>
            </div>
          )}
        </div>

        {info?.nextId && (
          <button
            onClick={() => nav(`/watch/${info.nextId}`, { replace: true })}
            className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black shadow-lg transition hover:scale-105 hover:bg-white/90"
          >
            <span>Siguiente</span>
            <IconPlay className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Video */}
      <video
        ref={video}
        key={id}
        src={src}
        autoPlay
        preload="auto"
        playsInline
        onClick={() => {
          pokeHud()
          setShowGear(false)
          togglePlay()
        }}
        onDoubleClick={toggleFull}
        className="h-full w-full object-contain"
        onPlay={() => setPlaying(true)}
        onPause={(e) => {
          setPlaying(false)
          saveProgress(e.currentTarget)
        }}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onProgress={(e) => {
          const v = e.currentTarget
          if (v.buffered.length > 0) {
            const end = v.buffered.end(v.buffered.length - 1)
            if (Math.abs(end - lastBuf.current) >= 1.5) {
              lastBuf.current = end
              setBuf(end)
            }
          }
        }}
        onVolumeChange={(e) => {
          setVol(e.currentTarget.volume)
          setMuted(e.currentTarget.muted)
        }}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget
          setDur(v.duration || 0)
          lastSec.current = -1
          lastBuf.current = -1
          const t = Number(localStorage.getItem(KEY + id) ?? 0)
          if (t > 5 && t < (v.duration || Infinity) - 3) v.currentTime = t
        }}
        onTimeUpdate={(e) => {
          const v = e.currentTarget
          const sec = Math.floor(v.currentTime)
          if (sec !== lastSec.current) {
            lastSec.current = sec
            setCur(v.currentTime)
            if (v.duration > 0) setDur(v.duration)
          }
          const now = Date.now()
          if (now - lastSaved.current >= 5000) {
            lastSaved.current = now
            saveProgress(v)
          }
        }}
        onEnded={() => {
          setPlaying(false)
          if (info?.nextId) setCountdown(8)
        }}
      >
        {subUrl && <track kind="subtitles" label="Español" srcLang="es" src={subUrl} default />}
      </video>

      {/* Botón central al pausar o spinner */}
      {buffering && playing && !toast && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        </div>
      )}

      {!playing && !toast && !countdown && (
        <button
          aria-label="Reproducir"
          onClick={togglePlay}
          className="absolute left-1/2 top-1/2 z-10 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white shadow-2xl backdrop-blur-md transition hover:scale-110 hover:bg-white hover:text-black"
        >
          <IconPlay className="ml-1 h-9 w-9" />
        </button>
      )}

      {toast && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/15 bg-black/75 px-6 py-3 text-xl font-bold tracking-wide backdrop-blur-md">
          {toast}
        </div>
      )}

      {/* Cuenta regresiva siguiente episodio */}
      {countdown !== null && info?.nextId && (
        <div className="absolute bottom-28 right-6 z-20 rounded-2xl border border-white/15 bg-black/85 p-4 shadow-2xl backdrop-blur-md">
          <div className="text-xs text-white/60">Siguiente episodio en {countdown} s</div>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => nav(`/watch/${info.nextId}`, { replace: true })}
              className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black"
            >
              Reproducir ahora
            </button>
            <button
              onClick={() => setCountdown(null)}
              className="rounded-full border border-white/20 px-3 py-1.5 text-xs hover:bg-white/10"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Controles inferiores */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/60 to-transparent px-4 pb-4 pt-12 transition-opacity duration-300 sm:px-6 ${
          showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {/* Scrubber */}
        <div
          ref={bar}
          onPointerDown={(e) => {
            dragging.current = true
            seekAtClientX(e.clientX)
          }}
          onMouseMove={(e) => {
            if (!dur || hoverRaf.current) return
            const cx = e.clientX
            hoverRaf.current = requestAnimationFrame(() => {
              hoverRaf.current = 0
              const p = pctFromClientX(cx)
              setHoverBar({ pct: p * 100, time: p * dur })
            })
          }}
          onMouseLeave={() => {
            if (hoverRaf.current) {
              cancelAnimationFrame(hoverRaf.current)
              hoverRaf.current = 0
            }
            setHoverBar(null)
          }}
          className="group/bar relative mb-3 flex h-5 cursor-pointer items-center"
        >
          {hoverBar && (
            <div
              className="pointer-events-none absolute -top-8 -translate-x-1/2 rounded-md bg-black/85 px-2 py-0.5 text-[11px] font-medium tabular-nums text-white shadow ring-1 ring-white/15"
              style={{ left: `${hoverBar.pct}%` }}
            >
              {fmt(hoverBar.time)}
            </div>
          )}
          <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/20 transition-all group-hover/bar:h-1.5">
            <div className="absolute inset-y-0 left-0 bg-white/30" style={{ width: `${bufPct}%` }} />
            <div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${pct}%` }} />
          </div>
          <div
            className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.8)] transition-transform group-hover/bar:scale-100"
            style={{ left: `${pct}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          {/* Izquierda */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              aria-label={playing ? 'Pausar' : 'Reproducir'}
              onClick={togglePlay}
              className="flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:bg-white/15"
            >
              {playing ? <IconPause className="h-6 w-6" /> : <IconPlay className="h-6 w-6" />}
            </button>
            <button
              aria-label="Retroceder 10 segundos"
              onClick={() => seekBy(-10)}
              className="hidden h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white sm:flex"
            >
              <IconReplay10 className="h-5 w-5" />
            </button>
            <button
              aria-label="Adelantar 10 segundos"
              onClick={() => seekBy(10)}
              className="hidden h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white sm:flex"
            >
              <IconForward10 className="h-5 w-5" />
            </button>

            {/* Volumen */}
            <div className="group/vol flex items-center gap-1">
              <button
                aria-label="Silenciar"
                onClick={() => {
                  const v = video.current
                  if (v) v.muted = !v.muted
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15"
              >
                <IconVolume muted={muted || vol === 0} low={vol > 0 && vol < 0.5} className="h-5 w-5" />
              </button>
              <input
                aria-label="Volumen"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : vol}
                onChange={(e) => {
                  const v = video.current
                  if (!v) return
                  const nv = Number(e.target.value)
                  v.volume = nv
                  v.muted = nv === 0
                }}
                className="hidden w-0 cursor-pointer accent-white opacity-0 transition-all duration-200 group-hover/vol:w-20 group-hover/vol:opacity-100 sm:block"
              />
            </div>

            <span className="ml-1 text-xs font-medium tabular-nums text-white/80 sm:text-sm">
              {fmt(cur)} <span className="text-white/40">/</span> {fmt(dur)}
            </span>
          </div>

          {/* Derecha */}
          <div className="relative flex items-center gap-1 sm:gap-1.5">
            {subUrl && (
              <button
                aria-label="Activar o desactivar subtítulos"
                onClick={() => setSubOn((s) => !s)}
                className={`flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-semibold transition ${
                  subOn ? 'bg-white text-black' : 'text-white/80 hover:bg-white/15'
                }`}
              >
                <IconCC className="h-4 w-4" />
              </button>
            )}
            <label
              title="Cargar subtítulos (.srt / .vtt)"
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs text-white/85 transition hover:bg-white/15"
            >
              <IconCC className="h-5 w-5" />
              <span className="hidden sm:inline">{subUrl ? 'Cambiar' : '.srt'}</span>
              <input
                type="file"
                accept=".srt,.vtt"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  const txt = await f.text()
                  const vtt = f.name.endsWith('.vtt') ? txt : srtToVtt(txt)
                  if (subUrl) URL.revokeObjectURL(subUrl)
                  setSubUrl(URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' })))
                  setSubOn(true)
                  say('Subtítulos cargados')
                }}
              />
            </label>

            <button
              aria-label="Ajustes de reproducción"
              onClick={() => setShowGear((g) => !g)}
              className="flex h-9 items-center gap-1 rounded-full px-2.5 text-white/85 transition hover:bg-white/15"
            >
              <IconSettings className={`h-5 w-5 transition-transform duration-300 ${showGear ? 'rotate-45 text-white' : ''}`} />
              {rate !== 1 && <span className="text-xs font-semibold">{rate}x</span>}
            </button>

            {showGear && (
              <div className="absolute bottom-12 right-2 w-56 rounded-2xl border border-white/15 bg-black/90 p-3.5 text-xs shadow-2xl backdrop-blur-xl">
                <div className="mb-2 font-semibold text-white/60">Velocidad</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => (
                    <button
                      key={r}
                      onClick={() => {
                        if (video.current) video.current.playbackRate = r
                        setRate(r)
                        setShowGear(false)
                      }}
                      className={`rounded-lg py-1.5 transition ${
                        r === rate ? 'bg-white font-bold text-black' : 'bg-white/10 text-white/85 hover:bg-white/20'
                      }`}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
                <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] leading-relaxed text-white/45">
                  Espacio pausa · ←/→ ±10s · F pantalla · M silencio
                </div>
              </div>
            )}

            {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
              <button
                aria-label="Ventana flotante (PiP)"
                onClick={togglePip}
                className="hidden h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 sm:flex"
              >
                <IconPip className="h-5 w-5" />
              </button>
            )}

            <button
              aria-label="Pantalla completa"
              onClick={toggleFull}
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15"
            >
              <IconFullscreen exit={isFull} className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
