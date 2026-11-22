import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ageRatingStyle, getPlatformDef, type MediaItem } from '../types'
import { useWatchlist } from '../hooks'

export function Hero({ items }: { items: MediaItem[] }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [wlPop, setWlPop] = useState(0)
  const wl = useWatchlist()
  const it = items[i]

  useEffect(() => {
    if (paused || items.length < 2) return
    const t = setInterval(() => setI((x) => (x + 1) % items.length), 8000)
    return () => clearInterval(t)
  }, [items.length, paused, i])

  // El fondo de constelaciones toma el tono de la película actual
  useEffect(() => {
    if (it) document.documentElement.style.setProperty('--tint', String(it.hue))
  }, [it])
  useEffect(
    () => () => {
      document.documentElement.style.removeProperty('--tint')
    },
    [],
  )

  if (!it) return null
  const playTo =
    it.type === 'movie'
      ? `/watch/${it.id}`
      : it.seasons?.[0]?.episodes?.[0]?.id
        ? `/watch/${it.seasons[0].episodes[0].id}`
        : `/details/${it.id}`
  const pDef = getPlatformDef(it.platform)
  const dur = it.runtimeMin ? `${Math.floor(it.runtimeMin / 60)}h ${it.runtimeMin % 60}m` : ''
  const inList = wl.has(it.id)

  return (
    <div
      className="relative flex min-h-[520px] items-end overflow-hidden px-4 pb-12 pt-28 sm:h-[78vh] sm:px-8 lg:px-14"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* capas de fondo con crossfade y zoom lento (Ken Burns) */}
      {items.map((b, n) => (
        <div
          key={b.id}
          aria-hidden
          className="absolute inset-0 transition-[opacity,transform] ease-out"
          style={{
            opacity: n === i ? 1 : 0,
            transform: n === i ? 'scale(1.06)' : 'scale(1)',
            transitionDuration: n === i ? '1200ms, 9000ms' : '1200ms, 0ms',
            backgroundImage: b.backdropUrl
              ? `url(${b.backdropUrl})`
              : `radial-gradient(ellipse at 70% 30%, hsl(${b.hue} 50% 30%), hsl(${b.hue} 40% 8%) 70%)`,
            backgroundSize: 'cover',
            backgroundPosition: 'center 25%',
          }}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-[#07070b] via-[#07070b]/40 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#07070b]/90 via-[#07070b]/40 to-transparent" />

      <div className="relative z-10 flex w-full flex-col justify-between gap-6 md:flex-row md:items-end">
        {/* Información principal izquierda */}
        <div key={it.id} className="animate-fade-up min-w-0 flex-1 max-w-xl">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-black/45 px-3 py-1 text-xs font-semibold text-white/85 backdrop-blur-md">
            {pDef?.logo ? (
              <img src={pDef.logo} alt={pDef.name} className="max-h-3.5 w-auto max-w-[64px] object-contain" />
            ) : (
              <span>{it.platform ?? 'Tendencia'}</span>
            )}
            <span className="text-white/30">·</span>
            <span className="uppercase tracking-wider text-[11px] text-white/75">
              {it.type === 'movie' ? 'Película' : 'Serie'}
            </span>
          </div>

          <h1 className="mt-3 line-clamp-2 text-3xl font-black leading-[1.08] tracking-tight drop-shadow sm:text-5xl">
            {it.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-white/75 sm:text-sm">
            <span className="font-bold text-amber-300">★ {it.rating.toFixed(1)}</span>
            {it.ageRating && (
              <span className={`rounded border px-1.5 py-0.5 text-[11px] font-bold leading-none ${ageRatingStyle(it.ageRating)}`}>
                {it.ageRating}
              </span>
            )}
            <span className="text-white/30">·</span>
            <span>{it.year}</span>
            {dur && (
              <>
                <span className="text-white/30">·</span>
                <span>{dur}</span>
              </>
            )}
            {it.genres.length > 0 && (
              <>
                <span className="text-white/30">·</span>
                <span className="truncate">{it.genres.slice(0, 3).join(' · ')}</span>
              </>
            )}
          </div>

          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-white/70 sm:line-clamp-3">{it.overview}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to={playTo}
              className="rounded-full bg-white px-7 py-3 text-sm font-bold text-black shadow-[0_8px_24px_rgba(255,255,255,0.2)] transition-all duration-200 hover:scale-105 hover:bg-white/95 active:scale-95"
            >
              ▶ Ver ahora
            </Link>
            <Link
              to={`/details/${it.id}`}
              className="rounded-full border border-white/20 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition-all duration-200 hover:scale-105 hover:border-white/45 hover:bg-white/20 active:scale-95"
            >
              Más info
            </Link>
            <button
              onClick={() => {
                wl.toggle(it.id)
                setWlPop((k) => k + 1)
              }}
              title={inList ? 'Quitar de Mi lista' : 'Agregar a Mi lista'}
              aria-label={inList ? 'Quitar de Mi lista' : 'Agregar a Mi lista'}
              className={`group flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-250 hover:scale-110 active:scale-90 ${
                inList
                  ? 'border-white/60 bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.35)]'
                  : 'border-white/20 bg-white/10 text-white/90 hover:border-white/45 hover:bg-white/20'
              }`}
            >
              <span key={wlPop} className={wlPop ? 'animate-btn-pop inline-flex' : 'inline-flex'}>
                {inList ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                )}
              </span>
            </button>
          </div>
        </div>

        {/* Selector de miniaturas 16:9 abajo-derecha */}
        {items.length > 1 && (
          <div className="flex shrink-0 items-center gap-2 self-start md:self-end">
            {items.map((slide, n) => {
              const active = n === i
              return (
                <button
                  key={slide.id}
                  aria-label={`Ver ${slide.title}`}
                  title={slide.title}
                  onClick={() => setI(n)}
                  className={`relative aspect-video w-16 overflow-hidden rounded-lg border transition-all duration-300 lg:w-20 ${
                    active
                      ? 'scale-105 border-white shadow-[0_6px_20px_rgba(0,0,0,0.8)] ring-1 ring-white/40'
                      : 'border-white/15 opacity-55 hover:scale-105 hover:border-white/40 hover:opacity-100 active:scale-95'
                  }`}
                  style={
                    slide.backdropUrl || slide.posterUrl
                      ? {
                          backgroundImage: `url(${slide.backdropUrl ?? slide.posterUrl})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }
                      : {
                          backgroundImage: `linear-gradient(135deg, hsl(${slide.hue} 55% 35%), #0a0a12)`,
                        }
                  }
                >
                  {active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white" />}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
