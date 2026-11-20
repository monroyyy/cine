import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { MediaItem } from '../types'
import { useWatchlist } from '../hooks'

export function Hero({ items }: { items: MediaItem[] }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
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
  const go = (d: number) => setI((x) => (x + d + items.length) % items.length)
  const playTo =
    it.type === 'movie'
      ? `/watch/${it.id}`
      : it.seasons?.[0]?.episodes?.[0]?.id
        ? `/watch/${it.seasons[0].episodes[0].id}`
        : `/details/${it.id}`

  return (
    <div
      className="relative flex h-[70vh] min-h-[420px] items-end overflow-hidden px-4 pb-16 sm:px-8 lg:px-16"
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
            transform: n === i ? 'scale(1.08)' : 'scale(1)',
            transitionDuration: n === i ? '1200ms, 9000ms' : '1200ms, 0ms',
            backgroundImage: b.backdropUrl
              ? `url(${b.backdropUrl})`
              : `radial-gradient(ellipse at 70% 30%, hsl(${b.hue} 50% 30%), hsl(${b.hue} 40% 8%) 70%)`,
            backgroundSize: 'cover',
          }}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-[#07070b] via-transparent to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#07070b]/70 via-transparent to-transparent" />

      <div key={it.id} className="animate-fade-up relative max-w-xl">
        <span className="rounded bg-white/10 px-2 py-1 text-xs font-bold tracking-wide uppercase backdrop-blur">
          {it.type === 'movie' ? 'Película' : 'Serie'} · {it.platform ?? 'Tendencia'}
        </span>
        <h1 className="mt-3 text-4xl font-black drop-shadow sm:text-6xl">{it.title}</h1>
        <div className="mt-2 text-sm text-white/60">
          ★ {it.rating.toFixed(1)} · {it.year} · {it.genres.join(' · ')}
        </div>
        <p className="mt-3 line-clamp-3 text-sm text-white/70">{it.overview}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to={playTo}
            className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black transition hover:scale-105 hover:bg-white/90"
          >
            ▶ Ver ahora
          </Link>
          <Link
            to={`/details/${it.id}`}
            className="rounded-full border border-white/15 bg-black/40 px-6 py-2.5 text-sm font-semibold backdrop-blur transition hover:bg-white/10"
          >
            ⓘ Más info
          </Link>
          <button
            onClick={() => wl.toggle(it.id)}
            className="rounded-full border border-white/15 bg-black/40 px-6 py-2.5 text-sm font-semibold backdrop-blur transition hover:bg-white/10"
          >
            {wl.has(it.id) ? '✓ En mi lista' : '＋ Mi lista'}
          </button>
        </div>
      </div>

      {items.length > 1 && (
        <>
          <button
            aria-label="Anterior"
            onClick={() => go(-1)}
            className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 rounded-full bg-black/40 text-xl backdrop-blur transition hover:bg-white/20 md:block"
          >
            ‹
          </button>
          <button
            aria-label="Siguiente"
            onClick={() => go(1)}
            className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 rounded-full bg-black/40 text-xl backdrop-blur transition hover:bg-white/20 md:block"
          >
            ›
          </button>
        </>
      )}
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-1.5">
        {items.map((_, n) => (
          <button
            key={n}
            aria-label={`Slide ${n + 1}`}
            onClick={() => setI(n)}
            className={`h-1.5 rounded-full transition-all ${n === i ? 'w-6 bg-white' : 'w-1.5 bg-white/30'}`}
          />
        ))}
      </div>
    </div>
  )
}
