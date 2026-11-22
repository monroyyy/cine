import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAsync } from '../hooks'

interface Entry {
  watchId: string
  itemId: string
  progress: number
  remainMin: number
  ts: number
}

/** Lee todo el progreso guardado en localStorage, ordenado del más reciente al más antiguo (sin límite). */
export function readContinueEntries(): Entry[] {
  const out: Entry[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i) ?? ''
    if (!k.startsWith('homecine:progress:')) continue
    const watchId = k.slice('homecine:progress:'.length)
    const t = Number(localStorage.getItem(k))
    const d = Number(localStorage.getItem('homecine:dur:' + watchId))
    const ts = Number(localStorage.getItem('homecine:ts:' + watchId) ?? 0)
    if (t > 5 && d > 0 && t / d < 0.95) {
      out.push({
        watchId,
        itemId: watchId.split('-s')[0],
        progress: t / d,
        remainMin: Math.max(1, Math.round((d - t) / 60)),
        ts,
      })
    }
  }
  return out.sort((a, b) => b.ts - a.ts)
}

export function ContinueRow() {
  const scroller = useRef<HTMLDivElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  const { data } = useAsync(async () => {
    const entries = readContinueEntries()
    const items = await Promise.all(
      entries.map(async (e) => {
        try {
          return await api.get(e.itemId)
        } catch {
          localStorage.removeItem('homecine:progress:' + e.watchId)
          localStorage.removeItem('homecine:dur:' + e.watchId)
          localStorage.removeItem('homecine:ts:' + e.watchId)
          return undefined
        }
      }),
    )
    return entries.flatMap((e, i) => (items[i] ? [{ ...e, item: items[i]! }] : []))
  }, [])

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
  }, [data?.length])

  if (!data?.length) return null

  const by = (d: number) =>
    scroller.current?.scrollBy({ left: d * scroller.current.clientWidth * 0.85, behavior: 'smooth' })
  const arrow =
    'group/btn absolute top-[calc(50%-0.5rem)] z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center bg-transparent text-white/85 transition-all duration-300 hover:text-white md:flex md:opacity-0 group-hover/row:md:opacity-100'

  return (
    <section className="group/row relative mt-8">
      <h2 className="mb-3 border-l-2 border-white/80 pl-3 text-xl font-bold">Continuar viendo</h2>
      {canLeft && (
        <button aria-label="Anterior" tabIndex={-1} onClick={() => by(-1)} className={`${arrow} -left-2`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="h-10 w-10 [filter:drop-shadow(0_2px_10px_rgba(0,0,0,0.95))_drop-shadow(0_0_3px_rgba(0,0,0,0.85))] transition-all duration-300 group-hover/btn:-translate-x-1 group-hover/btn:scale-110">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
      )}
      {canRight && (
        <button aria-label="Siguiente" tabIndex={-1} onClick={() => by(1)} className={`${arrow} -right-2`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="h-10 w-10 [filter:drop-shadow(0_2px_10px_rgba(0,0,0,0.95))_drop-shadow(0_0_3px_rgba(0,0,0,0.85))] transition-all duration-300 group-hover/btn:translate-x-1 group-hover/btn:scale-110">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      )}
      <div ref={scroller} className="no-scrollbar -mx-2 flex gap-4 overflow-x-auto px-2 py-2">
        {data.map((e) => {
          const bg = e.item.backdropUrl ?? e.item.posterUrl
          return (
            <Link
              key={e.watchId}
              to={`/watch/${e.watchId}`}
              className="group w-64 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-white/30 hover:bg-white/[0.06] hover:shadow-[0_14px_34px_rgba(0,0,0,0.65)] sm:w-72"
            >
              <div
                className="relative aspect-video w-full overflow-hidden bg-black/60"
                style={
                  bg
                    ? { backgroundImage: `url(${bg})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                    : { backgroundImage: `linear-gradient(135deg, hsl(${e.item.hue} 50% 26%), #0b0b12)` }
                }
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-11 w-11 scale-90 items-center justify-center rounded-full border border-white/40 bg-black/55 pl-0.5 text-base text-white opacity-0 backdrop-blur-md transition-all duration-300 group-hover:scale-100 group-hover:bg-white group-hover:text-black group-hover:opacity-100">
                    ▶
                  </span>
                </div>
                <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white/90 backdrop-blur-sm">
                  Faltan {e.remainMin} min
                </span>
                <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                  <div className="h-full bg-red-500" style={{ width: `${Math.round(e.progress * 100)}%` }} />
                </div>
              </div>
              <div className="p-3">
                <div className="truncate text-sm font-bold text-white">{e.item.title}</div>
                <div className="mt-0.5 text-xs text-white/50">
                  {e.item.year} · {e.item.type === 'movie' ? 'Película' : 'Serie'}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
