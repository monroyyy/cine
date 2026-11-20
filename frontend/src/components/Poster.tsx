import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { getPlatformDef, type MediaItem } from '../types'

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
}: {
  item: MediaItem
  /** 0-1: muestra barra de progreso (Continuar viendo) */
  progress?: number
  to?: string
}) {
  return (
    <Link to={to ?? `/details/${item.id}`} className="group block w-36 shrink-0 sm:w-44">
      <div className="relative transition-all duration-300 group-hover:z-10 group-hover:-translate-y-1 group-hover:scale-[1.06] group-hover:shadow-[0_12px_30px_rgba(0,0,0,0.6)]">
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
      <div className="text-xs text-white/40">
        {item.year} · {item.type === 'movie' ? 'Película' : 'Serie'}
      </div>
    </Link>
  )
}

export function PosterRow({ title, items }: { title: string; items: MediaItem[] }) {
  const scroller = useRef<HTMLDivElement>(null)
  const by = (d: number) =>
    scroller.current?.scrollBy({ left: d * scroller.current.clientWidth * 0.85, behavior: 'smooth' })
  const arrow =
    'absolute top-[calc(50%-1rem)] z-20 hidden h-11 w-11 -translate-y-1/2 rounded-full bg-black/70 text-2xl backdrop-blur transition hover:bg-white/25 md:flex md:items-center md:justify-center md:opacity-0 group-hover/row:md:opacity-100'
  return (
    <section className="group/row relative mt-8">
      <h2 className="mb-3 border-l-2 border-white/80 pl-3 text-xl font-bold">{title}</h2>
      <button aria-label="Anterior" tabIndex={-1} onClick={() => by(-1)} className={`${arrow} -left-3`}>
        ‹
      </button>
      <button aria-label="Siguiente" tabIndex={-1} onClick={() => by(1)} className={`${arrow} -right-3`}>
        ›
      </button>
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

export function Grid({ items }: { items: MediaItem[] }) {
  if (!items.length) return <p className="text-white/50">Sin resultados.</p>
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-5">
      {items.map((i, n) => (
        <div key={i.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(n, 12) * 30}ms` }}>
          <PosterCard item={i} />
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
