import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ageRatingStyle, getPlatformDef, type MediaItem } from '../types'

export function posterBg(item: MediaItem) {
  return item.posterUrl
    ? { backgroundImage: `url(${item.posterUrl})`, backgroundSize: 'cover' }
    : {
        backgroundImage: `linear-gradient(160deg, hsl(${item.hue} 55% 38%), hsl(${(item.hue + 40) % 360} 60% 12%))`,
      }
}

export function PosterArt({ item, className = '' }: { item: MediaItem; className?: string }) {
  return (
    <div
      className={`relative aspect-[2/3] overflow-hidden rounded-xl ${className}`}
      style={posterBg(item)}
    >
      {!item.posterUrl && (
        <span className="absolute inset-x-0 bottom-0 p-3 text-center text-sm font-bold tracking-widest uppercase text-white/80">
          {item.title}
        </span>
      )}
    </div>
  )
}

export function PosterCard({
  item,
  progress,
  to,
  fluid = false,
}: {
  item: MediaItem
  /** 0-1: muestra barra de progreso (Continuar viendo) */
  progress?: number
  to?: string
  /** Ocupa todo el ancho de la columna en grids espaciados */
  fluid?: boolean
}) {
  return (
    <Link
      to={to ?? `/details/${item.id}`}
      className={`group block ${fluid ? 'w-full' : 'w-36 shrink-0 sm:w-44'}`}
    >
      <div className="relative transition-all duration-300 group-hover:z-10 group-hover:-translate-y-1.5 group-hover:scale-[1.04] group-hover:shadow-[0_16px_36px_rgba(0,0,0,0.65)] group-active:scale-[0.98]">
        <PosterArt item={item} />
        {/* destello diagonal */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
          <div className="absolute -left-full top-0 h-full w-1/2 -skew-x-12 bg-white/20 blur-sm transition-all duration-700 group-hover:left-[150%]" />
        </div>
        {/* panel expandido */}
        <div className="absolute inset-0 flex flex-col justify-end rounded-xl bg-gradient-to-t from-black/90 via-black/40 to-transparent p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-white text-black">▶</span>
          <span className="line-clamp-1 text-[11px] text-white/80">{item.genres.join(' · ')}</span>
          <span className="line-clamp-3 text-[11px] text-white/60">{item.overview}</span>
        </div>
        <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-xs backdrop-blur">
          ★ {item.rating.toFixed(1)}
        </span>
        {(() => {
          const pDef = getPlatformDef(item.platform)
          return pDef?.logo ? (
            <span className="absolute right-2 top-2 flex h-5 items-center rounded-md border border-white/15 bg-black/70 px-1.5 backdrop-blur-md">
              <img src={pDef.logo} alt={pDef.name} className="max-h-3 w-auto max-w-[46px] object-contain" />
            </span>
          ) : (
            <span className="absolute right-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white/85 backdrop-blur">
              {item.platform ?? 'HD'}
            </span>
          )
        })()}
        {progress !== undefined && (
          <div className="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded-full bg-white/20">
            <div className="h-full bg-white" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        )}
      </div>
      <div className="mt-2 truncate text-sm font-medium">{item.title}</div>
      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-white/45">
        <span>
          {item.year} · {item.type === 'movie' ? 'Película' : 'Serie'}
        </span>
        {item.ageRating && (
          <span className={`rounded border px-1 py-px text-[10px] font-bold leading-tight ${ageRatingStyle(item.ageRating)}`}>
            {item.ageRating}
          </span>
        )}
      </div>
    </Link>
  )
}

const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`h-10 w-10 [filter:drop-shadow(0_2px_10px_rgba(0,0,0,0.95))_drop-shadow(0_0_3px_rgba(0,0,0,0.85))] transition-all duration-300 ${
      dir === 'left'
        ? 'group-hover/btn:-translate-x-1 group-hover/btn:scale-110'
        : 'group-hover/btn:translate-x-1 group-hover/btn:scale-110'
    }`}
  >
    {dir === 'left' ? <path d="m15 18-6-6 6-6" /> : <path d="m9 18 6-6-6-6" />}
  </svg>
)

export function PosterRow({ title, items }: { title: string; items: MediaItem[] }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const update = () => {
      setCanLeft(el.scrollLeft > 4)
      setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [items.length])

  const by = (d: number) =>
    scroller.current?.scrollBy({ left: d * scroller.current.clientWidth * 0.85, behavior: 'smooth' })

  const arrow =
    'group/btn absolute top-[calc(50%-1.15rem)] z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center bg-transparent text-white/85 transition-all duration-300 hover:text-white md:flex md:opacity-0 group-hover/row:md:opacity-100'
  return (
    <section className="group/row relative mt-8">
      <h2 className="mb-3 border-l-2 border-white/80 pl-3 text-xl font-bold">{title}</h2>
      {canLeft && (
        <button aria-label="Anterior" tabIndex={-1} onClick={() => by(-1)} className={`${arrow} -left-2`}>
          <Chevron dir="left" />
        </button>
      )}
      {canRight && (
        <button aria-label="Siguiente" tabIndex={-1} onClick={() => by(1)} className={`${arrow} -right-2`}>
          <Chevron dir="right" />
        </button>
      )}
      <div ref={scroller} className="no-scrollbar -mx-2 flex gap-4 overflow-x-auto px-2 py-3">
        {items.map((i, n) => (
          <div key={i.id} className="shrink-0 animate-fade-up" style={{ animationDelay: `${Math.min(n, 10) * 40}ms` }}>
            <PosterCard item={i} />
          </div>
        ))}
      </div>
    </section>
  )
}

export function TopTenRow({ title = 'Top 10 en HomeCine', items }: { title?: string; items: MediaItem[] }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)
  const top = items.slice(0, 10)

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const update = () => {
      setCanLeft(el.scrollLeft > 4)
      setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [top.length])

  if (!top.length) return null
  const by = (d: number) =>
    scroller.current?.scrollBy({ left: d * scroller.current.clientWidth * 0.85, behavior: 'smooth' })
  const arrow =
    'group/btn absolute top-[calc(50%-0.5rem)] z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center bg-transparent text-white/85 transition-all duration-300 hover:text-white md:flex md:opacity-0 group-hover/row:md:opacity-100'

  return (
    <section className="group/row relative mt-10">
      <h2 className="mb-3 border-l-2 border-amber-400 pl-3 text-xl font-bold">{title}</h2>
      {canLeft && (
        <button aria-label="Anterior" tabIndex={-1} onClick={() => by(-1)} className={`${arrow} -left-2`}>
          <Chevron dir="left" />
        </button>
      )}
      {canRight && (
        <button aria-label="Siguiente" tabIndex={-1} onClick={() => by(1)} className={`${arrow} -right-2`}>
          <Chevron dir="right" />
        </button>
      )}
      <div ref={scroller} className="no-scrollbar -mx-2 flex gap-6 overflow-x-auto px-2 py-3">
        {top.map((item, idx) => {
          const rankClass =
            idx === 0 ? 'rank-gold' : idx === 1 ? 'rank-silver' : idx === 2 ? 'rank-bronze' : 'rank-muted'
          return (
            <div
              key={item.id}
              className="group/rank animate-fade-up flex shrink-0 items-end"
              style={{ animationDelay: `${Math.min(idx, 9) * 40}ms` }}
            >
              <span
                className={`top-rank-num ${rankClass} -mr-1.5 pb-10 pr-1 transition-transform duration-300 group-hover/rank:-translate-y-2 group-hover/rank:scale-105`}
              >
                {idx + 1}
              </span>
              <div className="relative z-10">
                <PosterCard item={item} />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function Grid({ items }: { items: MediaItem[] }) {
  if (!items.length) return <p className="text-white/50">Sin resultados.</p>
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {items.map((i, n) => (
        <div key={i.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(n, 14) * 35}ms` }}>
          <PosterCard item={i} fluid />
        </div>
      ))}
    </div>
  )
}

export function SkeletonRow() {
  return (
    <div className="mt-8">
      <div className="skeleton mb-3 h-6 w-40 rounded" />
      <div className="flex gap-4 overflow-hidden py-3">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="w-36 shrink-0 sm:w-44">
            <div className="skeleton aspect-[2/3] rounded-xl" />
            <div className="skeleton mt-2 h-4 w-3/4 rounded" />
          </div>
        ))}
      </div>
    </div>
  )
}
