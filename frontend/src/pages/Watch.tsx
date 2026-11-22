import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAsync } from '../hooks'
import { ageRatingStyle, type SubtitleTrack } from '../types'
import {
  IconBack,
  IconCC,
  IconForward10,
  IconFullscreen,
  IconPause,
  IconPip,
  IconPlay,
  IconReplay10,
  IconRestart,
  IconSettings,
  IconSkip,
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
  const [showSubs, setShowSubs] = useState(false)
  const [buffering, setBuffering] = useState(true)
  const [hoverBar, setHoverBar] = useState<{ pct: number; time: number } | null>(null)
  const [toast, setToast] = useState('')
  const [hud, setHud] = useState(true)
  const [subUrl, setSubUrl] = useState<string | null>(null)
  const [subLabel, setSubLabel] = useState('Español')
  const [activeSubKey, setActiveSubKey] = useState<string>('off')
  const [subLoading, setSubLoading] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [dismissNext, setDismissNext] = useState(false)
  const [showMovieRec, setShowMovieRec] = useState(false)
  const [dismissRec, setDismissRec] = useState(false)
  const [showAdvisory, setShowAdvisory] = useState(false)
  // Micro-animaciones interactivas
  const [seekFx, setSeekFx] = useState<{ dir: -1 | 1; amount: number; key: number } | null>(null)
  const [playFx, setPlayFx] = useState<{ paused: boolean; key: number } | null>(null)
  const [animKey, setAnimKey] = useState({ back: 0, fwd: 0, restart: 0, next: 0, full: 0 })

  const toastTimer = useRef<number>(0)
  const seekFxTimer = useRef<number>(0)
  const playFxTimer = useRef<number>(0)
  const seekStreak = useRef<{ dir: number; amount: number }>({ dir: 0, amount: 0 })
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
    localStorage.setItem('homecine:ts:' + id, String(Date.now()))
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

  const { data: segments } = useAsync(
    () => (api.getMediaSegments ? api.getMediaSegments(id) : Promise.resolve([])),
    [id],
  )
  const introSeg = segments?.find((s) => s.type === 'Intro')
  const outroSeg = segments?.find((s) => s.type === 'Outro')
  const showSkipIntro = Boolean(introSeg && cur >= introSeg.startSec && cur < introSeg.endSec - 0.5)

  const skipIntro = () => {
    const v = video.current
    if (!v || !introSeg) return
    v.currentTime = introSeg.endSec
    setCur(introSeg.endSec)
  }

  const restartEpisode = () => {
    const v = video.current
    if (!v) return
    v.currentTime = 0
    setCur(0)
    setCountdown(null)
    setDismissNext(false)
    setShowMovieRec(false)
    setDismissRec(false)
    localStorage.setItem(KEY + id, '0')
    setAnimKey((k) => ({ ...k, restart: k.restart + 1 }))
    v.play().catch(() => {})
  }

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
      setShowSubs(false)
      setHud(false)
    }, 2600)
  }

  const back = () => (history.length > 1 ? nav(-1) : nav('/'))

  const togglePlay = () => {
    const v = video.current
    if (!v) return
    const willPlay = v.paused
    if (willPlay) v.play()
    else v.pause()
    setPlayFx({ paused: !willPlay, key: Date.now() })
    clearTimeout(playFxTimer.current)
    playFxTimer.current = window.setTimeout(() => setPlayFx(null), 620)
  }

  const seekBy = (delta: number) => {
    const v = video.current
    if (!v) return
    v.currentTime = Math.min(v.duration || Infinity, Math.max(0, v.currentTime + delta))
    const dir: -1 | 1 = delta > 0 ? 1 : -1
    const nextAmt = seekStreak.current.dir === dir ? seekStreak.current.amount + Math.abs(delta) : Math.abs(delta)
    seekStreak.current = { dir, amount: nextAmt }
    setSeekFx({ dir, amount: nextAmt, key: Date.now() })
    setAnimKey((k) => (dir > 0 ? { ...k, fwd: k.fwd + 1 } : { ...k, back: k.back + 1 }))
    clearTimeout(seekFxTimer.current)
    seekFxTimer.current = window.setTimeout(() => {
      seekStreak.current = { dir: 0, amount: 0 }
      setSeekFx(null)
    }, 700)
  }

  const toggleFull = () => {
    setAnimKey((k) => ({ ...k, full: k.full + 1 }))
    if (document.fullscreenElement) document.exitFullscreen()
    else root.current?.requestFullscreen()
  }

  const goNextEpisode = () => {
    if (!info?.nextId) return
    setAnimKey((k) => ({ ...k, next: k.next + 1 }))
    window.setTimeout(() => nav(`/watch/${info.nextId}`, { replace: true }), 180)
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

  const selectJellyfinSub = async (track: SubtitleTrack, silent = false) => {
    setSubLoading(true)
    try {
      const res = await fetch(track.url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const vtt = await res.text()
      const nextUrl = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt;charset=utf-8' }))
      setSubUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return nextUrl
      })
      setSubLabel(track.label)
      setActiveSubKey(String(track.index))
      localStorage.setItem('homecine:sub_pref', track.lang || 'spa')
      if (!silent) say(`Subtítulos: ${track.label}`)
    } catch {
      if (!silent) say('No se pudieron cargar los subtítulos')
    } finally {
      setSubLoading(false)
    }
  }

  const disableSubs = (silent = false) => {
    setActiveSubKey('off')
    setSubUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    localStorage.setItem('homecine:sub_pref', 'off')
    if (!silent) say('Subtítulos desactivados')
  }

  // Muestra el aviso de clasificación estilo Netflix durante los primeros 5.6s al iniciar
  useEffect(() => {
    if (!info?.ageRating) return
    setShowAdvisory(true)
    const t = window.setTimeout(() => setShowAdvisory(false), 5700)
    return () => clearTimeout(t)
  }, [id, info?.ageRating])

  useEffect(() => {
    setCountdown(null)
    setDismissNext(false)
    setShowMovieRec(false)
    setDismissRec(false)
    setShowSubs(false)
    setActiveSubKey('off')
    setSubUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    setBuffering(true)
    pokeHud()
  }, [id])

  // Auto-activa subtítulos si el usuario tenía un idioma guardado en preferencia
  useEffect(() => {
    const subs = info?.subtitles
    if (!subs?.length) return
    const pref = localStorage.getItem('homecine:sub_pref')
    if (!pref || pref === 'off') return
    const match =
      subs.find((s) => s.lang === pref && !s.isForced) ??
      subs.find((s) => s.lang === pref) ??
      subs.find((s) => (s.lang === 'spa' || s.lang === 'es') && !s.isForced) ??
      subs[0]
    if (match) void selectJellyfinSub(match, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, info?.subtitles?.length])

  // Activa la tarjeta "Siguiente episodio" o recomendación de película similar al iniciar créditos (Outro) o al final
  useEffect(() => {
    if (!dur) return
    const inOutro = Boolean(outroSeg && cur >= outroSeg.startSec)
    if (info?.nextId && !dismissNext && countdown === null) {
      const nearEnd = dur > 60 && dur - cur <= 20
      if (inOutro || nearEnd) setCountdown(15)
    } else if (!info?.nextId && info?.recommendedMovie && !dismissRec && !showMovieRec) {
      const nearEnd = dur > 120 && dur - cur <= 20
      if (inOutro || nearEnd) setShowMovieRec(true)
    }
  }, [cur, dur, outroSeg, info?.nextId, info?.recommendedMovie, dismissNext, countdown, dismissRec, showMovieRec])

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
      } else if (k === 'm') {
        v.muted = !v.muted
      } else if (k === 'c') {
        setShowSubs((s) => !s)
        setShowGear(false)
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
    for (let i = 0; i < v.textTracks.length; i++) {
      v.textTracks[i].mode = activeSubKey !== 'off' && subUrl ? 'showing' : 'hidden'
    }
  }, [activeSubKey, subUrl])

  const pct = dur > 0 ? (cur / dur) * 100 : 0
  const bufPct = dur > 0 ? (buf / dur) * 100 : 0
  const isNextScreen = countdown !== null && Boolean(info?.nextId)
  const isMovieRecScreen = showMovieRec && !info?.nextId && Boolean(info?.recommendedMovie)
  const isEndScreen = isNextScreen || isMovieRecScreen
  const showHud = !isEndScreen && (hud || !playing || showGear || showSubs)

  return (
    <div
      ref={root}
      className={`fixed inset-0 z-[60] select-none bg-black ${showHud || isNextScreen || showMovieRec ? 'cursor-default' : 'cursor-none'}`}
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
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight sm:text-lg">{info.label}</span>
                {info.ageRating && (
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none ${ageRatingStyle(info.ageRating)}`}>
                    {info.ageRating}
                  </span>
                )}
              </div>
              <div className="text-xs text-white/60">{info.sub}</div>
            </div>
          )}
        </div>
      </div>

      {/* Fondo cinematográfico Netflix PiP Cine (tanto para Siguiente episodio como para Recomendación de película) */}
      {isEndScreen && (
        <div className="animate-fade absolute inset-0 z-10 overflow-hidden bg-[#07070b]">
          {(isNextScreen
            ? info?.nextEpisode?.thumbUrl
            : info?.recommendedMovie?.backdropUrl ?? info?.recommendedMovie?.posterUrl) && (
            <div
              aria-hidden
              className="absolute inset-0 scale-105 opacity-55"
              style={{
                backgroundImage: `url(${
                  isNextScreen
                    ? info?.nextEpisode?.thumbUrl
                    : (info?.recommendedMovie?.backdropUrl ?? info?.recommendedMovie?.posterUrl)
                })`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#07070b] via-[#07070b]/75 to-black/35" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07070b]/90 via-[#07070b]/45 to-transparent" />
        </div>
      )}

      {/* Video (en pantalla final se encoge suavemente a mini ventana PiP arriba-izquierda) */}
      <video
        ref={video}
        key={id}
        src={src}
        autoPlay
        preload="auto"
        playsInline
        title={isEndScreen ? 'Clic para volver a los créditos' : undefined}
        onClick={() => {
          if (isEndScreen) {
            setCountdown(null)
            setDismissNext(true)
            setShowMovieRec(false)
            setDismissRec(true)
            pokeHud()
            return
          }
          pokeHud()
          setShowGear(false)
          setShowSubs(false)
          togglePlay()
        }}
        onDoubleClick={toggleFull}
        className={
          isEndScreen
            ? 'absolute left-6 top-6 z-40 aspect-video w-52 cursor-pointer rounded-xl border border-white/20 bg-black object-cover shadow-[0_18px_45px_rgba(0,0,0,0.85)] transition-all duration-500 hover:scale-105 hover:border-white/50 sm:left-10 sm:top-8 sm:w-64'
            : 'h-full w-full object-contain transition-all duration-500'
        }
        onPlay={() => {
          setPlaying(true)
          setBuffering(false)
        }}
        onPlaying={() => {
          setPlaying(true)
          setBuffering(false)
        }}
        onPause={(e) => {
          setPlaying(false)
          setBuffering(false)
          saveProgress(e.currentTarget)
        }}
        onWaiting={() => setBuffering(true)}
        onLoadedData={() => setBuffering(false)}
        onCanPlay={(e) => {
          setBuffering(false)
          const v = e.currentTarget
          if (v.paused && playing) {
            v.play().catch(() => {
              setPlaying(false)
              setBuffering(false)
            })
          }
        }}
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
          v.play().catch(() => {
            setPlaying(false)
            setBuffering(false)
          })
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
          if (info?.nextId) setCountdown(15)
          else if (info?.recommendedMovie) setShowMovieRec(true)
        }}
      >
        {subUrl && <track key={subUrl} kind="subtitles" label={subLabel} srcLang="es" src={subUrl} default />}
      </video>

      {/* Aviso 1 · Netflix Clásico: clasificación + descriptores al iniciar reproducción (5.6 s) */}
      {showAdvisory && info?.ageRating && !isEndScreen && (
        <div
          key={`adv-${id}`}
          className={`pointer-events-none absolute left-6 z-30 flex items-stretch gap-3.5 transition-[top] duration-300 sm:left-8 ${
            showHud ? 'top-20 sm:top-24' : 'top-8 sm:top-10'
          }`}
        >
          <div className="animate-advisory-bar w-[3px] shrink-0 rounded-full bg-red-500 shadow-[0_0_14px_rgba(239,68,68,0.75)]" />
          <div className="animate-advisory-text py-0.5 drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
            <div className="text-xs font-extrabold uppercase tracking-[0.12em] text-white sm:text-sm">
              Clasificación {info.ageRating}
            </div>
            {info.contentAdvisory && (
              <div className="mt-0.5 max-w-xs text-xs font-medium text-white/85 sm:max-w-sm sm:text-[13px]">
                {info.contentAdvisory}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Botón central al pausar o spinner */}
      {buffering && playing && !toast && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        </div>
      )}

      {!playing && !toast && !countdown && !playFx && !isEndScreen && (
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

      {/* Estilo A · Onda lateral + triple flecha pulsante al avanzar/retroceder ±10s */}
      {seekFx && !isNextScreen && (
        <div
          key={seekFx.key}
          className={`pointer-events-none absolute inset-y-0 z-20 flex w-2/5 items-center justify-center overflow-hidden ${
            seekFx.dir > 0 ? 'right-0' : 'left-0'
          }`}
        >
          <div className="relative flex h-44 w-44 items-center justify-center">
            <span className="animate-seek-ripple absolute inset-0 rounded-full bg-white/25" />
            <div className="relative flex flex-col items-center">
              <div className="flex gap-0.5 text-3xl font-light tracking-tighter text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                {seekFx.dir > 0 ? (
                  <>
                    <span className="animate-seek-chev-1">›</span>
                    <span className="animate-seek-chev-2">›</span>
                    <span className="animate-seek-chev-3">›</span>
                  </>
                ) : (
                  <>
                    <span className="animate-seek-chev-3">‹</span>
                    <span className="animate-seek-chev-2">‹</span>
                    <span className="animate-seek-chev-1">‹</span>
                  </>
                )}
              </div>
              <span className="mt-1 text-xs font-bold tracking-wider text-white/95 drop-shadow">
                {seekFx.dir > 0 ? `+${seekFx.amount}` : `-${seekFx.amount}`} s
              </span>
            </div>
          </div>
        </div>
      )}

      {/* P2 · Anillo pulso cristal Apple TV+ al pausar / reanudar */}
      {playFx && !isNextScreen && (
        <div
          key={playFx.key}
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <div className="relative flex items-center justify-center">
            <span className="animate-play-ring absolute h-20 w-20 rounded-full border-2 border-white/75" />
            <span className="animate-play-burst flex h-16 w-16 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md">
              {playFx.paused ? <IconPause className="h-7 w-7" /> : <IconPlay className="ml-0.5 h-7 w-7" />}
            </span>
          </div>
        </div>
      )}

      {/* Botón flotante "Omitir intro" — Intro C (minimalista sin caja con línea inferior animada) */}
      {showSkipIntro && !isNextScreen && (
        <button
          onClick={skipIntro}
          className="group animate-fade-up absolute bottom-28 right-8 z-50 flex items-center gap-2 px-2 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] transition-colors duration-300 hover:text-white sm:text-sm"
        >
          <span>Omitir intro</span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
          <span className="absolute inset-x-2 bottom-0.5 h-[1.5px] origin-left scale-x-50 bg-white/65 transition-transform duration-300 group-hover:scale-x-100 group-hover:bg-white" />
        </button>
      )}

      {/* Pantalla "Siguiente episodio" — Opción 1 (Netflix PiP Cine) */}
      {isNextScreen && info?.nextId && (
        <div className="animate-fade-up absolute inset-x-6 bottom-10 z-30 flex flex-col items-start sm:inset-x-10 sm:bottom-14">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-white/65">
            {info.nextEpisode
              ? `T${info.nextEpisode.season} · E${info.nextEpisode.number}${info.nextEpisode.runtimeMin ? `  ·  ${info.nextEpisode.runtimeMin} min` : ''}`
              : 'Siguiente episodio'}
          </div>
          <h2 className="mt-1.5 max-w-2xl text-3xl font-black tracking-tight text-white drop-shadow sm:text-4xl">
            {info.nextEpisode?.title ?? 'Siguiente episodio'}
          </h2>
          {info.nextEpisode?.overview && (
            <p className="mt-2.5 max-w-xl line-clamp-2 text-sm leading-relaxed text-white/70 sm:text-base">
              {info.nextEpisode.overview}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => nav(`/watch/${info.nextId}`, { replace: true })}
              className="relative overflow-hidden rounded-full bg-white/20 px-7 py-3 text-sm font-bold text-white transition hover:scale-[1.03]"
            >
              <span aria-hidden className="animate-fill-next absolute inset-0 bg-white" />
              <span className="relative z-10 flex items-center gap-2 text-white mix-blend-difference">
                <IconPlay className="h-4 w-4" />
                <span>Reproducir ahora ({countdown}s)</span>
              </span>
            </button>
            <button
              onClick={() => {
                setCountdown(null)
                setDismissNext(true)
              }}
              className="rounded-full bg-white/10 px-5 py-3 text-sm font-medium text-white/85 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
            >
              Ver créditos
            </button>
          </div>
        </div>
      )}

      {/* Recomendación de película similar al terminar — Rec 1 (Netflix PiP Cine, filtrada por género) */}
      {isMovieRecScreen && info?.recommendedMovie && (
        <div className="animate-fade-up absolute inset-x-6 bottom-10 z-30 flex flex-col items-start sm:inset-x-10 sm:bottom-14">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-white/65">
            <span>Porque viste {info.label}</span>
            <span className="text-white/35">·</span>
            <span>★ {info.recommendedMovie.rating.toFixed(1)} · {info.recommendedMovie.year}</span>
            {info.recommendedMovie.ageRating && (
              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-normal ${ageRatingStyle(info.recommendedMovie.ageRating)}`}>
                {info.recommendedMovie.ageRating}
              </span>
            )}
            {info.recommendedMovie.platform && (
              <>
                <span className="text-white/35">·</span>
                <span>{info.recommendedMovie.platform}</span>
              </>
            )}
          </div>
          <h2 className="mt-1.5 max-w-2xl text-3xl font-black tracking-tight text-white drop-shadow sm:text-4xl">
            {info.recommendedMovie.title}
          </h2>
          {info.recommendedMovie.overview && (
            <p className="mt-2.5 max-w-xl line-clamp-2 text-sm leading-relaxed text-white/70 sm:text-base">
              {info.recommendedMovie.overview}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => nav(`/watch/${info.recommendedMovie!.id}`, { replace: true })}
              className="flex items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-bold text-black transition hover:scale-[1.03] hover:bg-white/90"
            >
              <IconPlay className="h-4 w-4" />
              <span>Reproducir</span>
            </button>
            <button
              onClick={() => nav(`/details/${info.recommendedMovie!.id}`)}
              className="rounded-full bg-white/10 px-5 py-3 text-sm font-semibold text-white/85 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
            >
              Más info
            </button>
            <button
              onClick={() => {
                setShowMovieRec(false)
                setDismissRec(true)
              }}
              className="rounded-full bg-white/10 px-5 py-3 text-sm font-medium text-white/75 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
            >
              Ver créditos
            </button>
          </div>
        </div>
      )}

      {/* Controles inferiores */}
      <div
        className={`absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black/95 via-black/60 to-transparent px-4 pb-4 pt-12 transition-opacity duration-300 sm:px-6 ${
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
            <div className="absolute inset-y-0 left-0 rounded-full bg-white transition-[width] duration-300" style={{ width: `${pct}%` }} />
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
              aria-label="Reiniciar episodio"
              title="Reiniciar desde el principio"
              onClick={restartEpisode}
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white"
            >
              <span key={animKey.restart} className={animKey.restart ? 'animate-btn-back inline-flex' : 'inline-flex'}>
                <IconRestart className="h-5 w-5" />
              </span>
            </button>
            <button
              aria-label="Retroceder 10 segundos"
              onClick={() => seekBy(-10)}
              className="hidden h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white sm:flex"
            >
              <span key={animKey.back} className={animKey.back ? 'animate-btn-back inline-flex' : 'inline-flex'}>
                <IconReplay10 className="h-5 w-5" />
              </span>
            </button>
            <button
              aria-label="Adelantar 10 segundos"
              onClick={() => seekBy(10)}
              className="hidden h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white sm:flex"
            >
              <span key={animKey.fwd} className={animKey.fwd ? 'animate-btn-fwd inline-flex' : 'inline-flex'}>
                <IconForward10 className="h-5 w-5" />
              </span>
            </button>

            {/* Volumen — Vol B (línea fina + punto luminoso) */}
            <div className="group/vol flex items-center gap-1.5">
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
              <div className="relative hidden h-6 w-0 items-center overflow-visible opacity-0 transition-all duration-300 group-hover/vol:w-24 group-hover/vol:opacity-100 sm:flex">
                <div className="h-1 w-full rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.65)] transition-[width] duration-75"
                    style={{ width: `${muted ? 0 : Math.round(vol * 100)}%` }}
                  />
                </div>
                <div
                  className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)] transition-transform duration-150 group-hover/vol:scale-110"
                  style={{ left: `${muted ? 0 : Math.round(vol * 100)}%` }}
                />
                <input
                  aria-label="Volumen"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : vol}
                  onChange={(e) => {
                    const v = video.current
                    if (!v) return
                    const nv = Number(e.target.value)
                    v.volume = nv
                    v.muted = nv === 0
                  }}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </div>
            </div>

            <span className="ml-1 text-xs font-medium tabular-nums text-white/80 sm:text-sm">
              {fmt(cur)} <span className="text-white/40">/</span> {fmt(dur)}
            </span>
          </div>

          {/* Derecha */}
          <div className="relative flex items-center gap-1 sm:gap-1.5">
            {info?.nextId && (
              <button
                aria-label="Siguiente episodio"
                title={info.nextEpisode ? `Siguiente: ${info.nextEpisode.number}. ${info.nextEpisode.title}` : 'Siguiente episodio'}
                onClick={goNextEpisode}
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white"
              >
                <span key={animKey.next} className={animKey.next ? 'animate-btn-nudge inline-flex' : 'inline-flex'}>
                  <IconSkip className="h-5 w-5" />
                </span>
              </button>
            )}
            <button
              aria-label="Subtítulos"
              title="Subtítulos (C)"
              onClick={() => {
                setShowSubs((s) => !s)
                setShowGear(false)
              }}
              className={`flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition ${
                activeSubKey !== 'off'
                  ? 'bg-white text-black shadow-[0_0_16px_rgba(255,255,255,0.28)]'
                  : 'text-white/85 hover:bg-white/15 hover:text-white'
              }`}
            >
              <IconCC className="h-5 w-5" />
              {subLoading && <span className="h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />}
            </button>

            {showSubs && (
              <div className="animate-fade-up absolute bottom-12 right-12 w-60 rounded-2xl border border-white/15 bg-black/92 p-2.5 text-xs shadow-2xl backdrop-blur-xl">
                <div className="mb-1.5 flex items-center justify-between px-2 py-1">
                  <span className="font-semibold text-white/60">Subtítulos</span>
                  {info?.subtitles && info.subtitles.length > 0 && (
                    <span className="text-[10px] text-white/40">{info.subtitles.length} pistas</span>
                  )}
                </div>
                <div className="max-h-56 space-y-0.5 overflow-y-auto">
                  <button
                    onClick={() => {
                      disableSubs()
                      setShowSubs(false)
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition ${
                      activeSubKey === 'off'
                        ? 'bg-white font-semibold text-black'
                        : 'text-white/85 hover:bg-white/10'
                    }`}
                  >
                    <span>Desactivados</span>
                    {activeSubKey === 'off' && <span>✓</span>}
                  </button>
                  {(info?.subtitles ?? []).map((t) => {
                    const active = activeSubKey === String(t.index)
                    return (
                      <button
                        key={t.index}
                        onClick={() => {
                          void selectJellyfinSub(t)
                          setShowSubs(false)
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition ${
                          active ? 'bg-white font-semibold text-black' : 'text-white/85 hover:bg-white/10'
                        }`}
                      >
                        <span className="truncate">{t.label}</span>
                        {active && <span>✓</span>}
                      </button>
                    )
                  })}
                  {activeSubKey === 'local' && (
                    <div className="flex w-full items-center justify-between rounded-xl bg-white px-2.5 py-2 font-semibold text-black">
                      <span className="truncate">{subLabel}</span>
                      <span>✓</span>
                    </div>
                  )}
                </div>
                <div className="mt-2 border-t border-white/10 pt-2">
                  <label className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-2 font-medium text-white/85 transition hover:bg-white/20 hover:text-white">
                    <span>Cargar .srt / .vtt local…</span>
                    <input
                      type="file"
                      accept=".srt,.vtt"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0]
                        if (!f) return
                        const txt = await f.text()
                        const vtt = f.name.endsWith('.vtt') ? txt : srtToVtt(txt)
                        const nextUrl = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt;charset=utf-8' }))
                        setSubUrl((prev) => {
                          if (prev) URL.revokeObjectURL(prev)
                          return nextUrl
                        })
                        setSubLabel(f.name.replace(/\.(srt|vtt)$/i, ''))
                        setActiveSubKey('local')
                        setShowSubs(false)
                        say('Subtítulos cargados')
                      }}
                    />
                  </label>
                </div>
              </div>
            )}

            <button
              aria-label="Ajustes de reproducción"
              onClick={() => {
                setShowGear((g) => !g)
                setShowSubs(false)
              }}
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
                  Espacio pausa · ←/→ ±10s · C subtítulos · F pantalla · M silencio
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
              <span key={animKey.full} className={animKey.full ? 'animate-btn-pop inline-flex' : 'inline-flex'}>
                <IconFullscreen exit={isFull} className="h-5 w-5" />
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
