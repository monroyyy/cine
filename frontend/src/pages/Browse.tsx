import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useAsync, useWatchlist } from '../hooks'
import { Grid } from '../components/Poster'
import { PLATFORMS, getPlatformDef, type MediaType } from '../types'

const page = 'px-4 pb-12 pt-32 sm:px-8 sm:pt-24'
type SortKey = 'recent' | 'rating' | 'az'

export function Browse({ type }: { type: MediaType }) {
  const { data } = useAsync(() => api.list(type), [type])
  const [platform, setPlatform] = useState('Todas')
  const [genre, setGenre] = useState('Todos')
  const [sort, setSort] = useState<SortKey>('recent')

  const platforms = useMemo(() => {
    const present = new Set<string>()
    for (const it of data ?? []) if (it.platform) present.add(it.platform)
    const ordered = PLATFORMS.map((p) => p.name).filter(
      (n) => present.has(n) || ['Disney+', 'HBO Max', 'Netflix', 'Prime Video'].includes(n),
    )
    return ['Todas', ...ordered]
  }, [data])

  const genres = useMemo(() => {
    const set = new Set<string>()
    for (const it of data ?? []) {
      if (platform !== 'Todas' && it.platform !== platform) continue
      for (const g of it.genres) set.add(g)
    }
    return ['Todos', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))]
  }, [data, platform])

  const filtered = useMemo(() => {
    const list = (data ?? []).filter(
      (it) =>
        (platform === 'Todas' || it.platform === platform) &&
        (genre === 'Todos' || it.genres.includes(genre)),
    )
    return [...list].sort((a, b) => {
      if (sort === 'rating') return b.rating - a.rating
      if (sort === 'az') return a.title.localeCompare(b.title, 'es')
      return b.year - a.year
    })
  }, [data, platform, genre, sort])

  return (
    <div className={page}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{type === 'movie' ? 'Películas' : 'Series'}</h1>
        <select
          aria-label="Ordenar por"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="rounded-full border border-white/15 bg-black/60 px-4 py-1.5 text-sm outline-none focus:border-white/40"
        >
          <option value="recent">Más recientes</option>
          <option value="rating">Mejor calificación</option>
          <option value="az">A – Z</option>
        </select>
      </div>

      {/* Filtro por plataforma */}
      <div className="mb-4">
        <div className="mb-1 text-xs font-medium uppercase tracking-wider text-white/45">Plataforma</div>
        <div className="no-scrollbar -mx-8 -my-7 flex items-center gap-3.5 overflow-x-auto px-8 py-8">
          {platforms.map((p) => {
            const on = p === platform
            const def = getPlatformDef(p)
            const hue = def?.hue ?? 220
            return (
              <button
                key={p}
                title={p}
                onClick={() => {
                  setPlatform(p)
                  setGenre('Todos')
                }}
                style={{
                  ['--h' as string]: hue,
                  backgroundImage: on
                    ? `radial-gradient(125% 110% at 50% 0%, hsl(${hue} 90% 58% / 0.42) 0%, hsl(${hue} 80% 25% / 0.18) 60%, rgba(12, 12, 20, 0.92) 100%)`
                    : `radial-gradient(120% 100% at 50% 0%, hsl(${hue} 85% 55% / 0.18) 0%, hsl(${hue} 70% 18% / 0.06) 65%, rgba(12, 12, 18, 0.85) 100%)`,
                  boxShadow: on
                    ? `0 4px 16px -2px hsl(${hue} 90% 55% / 0.46), 0 0 10px -1px hsl(${hue} 85% 60% / 0.3), inset 0 1px 1px hsl(${hue} 95% 80% / 0.45)`
                    : `0 2px 10px -4px hsl(${hue} 85% 50% / 0.18), inset 0 1px 0.5px rgba(255, 255, 255, 0.12)`,
                  borderColor: on ? `hsl(${hue} 85% 65% / 0.85)` : `hsl(${hue} 70% 60% / 0.25)`,
                }}
                className={`group relative flex h-11 min-w-[122px] shrink-0 items-center justify-center gap-2 rounded-2xl border px-4 text-xs font-semibold backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.03] ${
                  on ? 'text-white' : 'text-white/80 hover:text-white'
                }`}
              >
                {def?.logo ? (
                  <img
                    src={def.logo}
                    alt={p}
                    className={`max-h-5 w-auto max-w-[88px] object-contain transition-all duration-300 ${
                      on
                        ? 'scale-105 brightness-110 drop-shadow-[0_2px_8px_rgba(255,255,255,0.28)]'
                        : 'opacity-85 group-hover:scale-105 group-hover:opacity-100'
                    }`}
                  />
                ) : (
                  <>
                    <span className="text-sm">{def?.icon ?? '✦'}</span>
                    <span>{p}</span>
                  </>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {genres.length > 2 && (
        <div className="mb-6">
          <div className="mb-1.5 text-xs font-medium uppercase tracking-wider text-white/45">Género</div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {genres.map((g) => (
              <button
                key={g}
                onClick={() => setGenre(g)}
                className={`shrink-0 rounded-full border px-3.5 py-1 text-xs transition-colors ${
                  g === genre
                    ? 'border-white/50 bg-white text-black font-semibold'
                    : 'border-white/10 bg-white/5 text-white/70 hover:border-white/25 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      )}

      <Grid items={filtered} />
    </div>
  )
}

export function Search() {
  const [sp] = useSearchParams()
  const q = sp.get('q') ?? ''
  const { data } = useAsync(() => api.search(q), [q])
  return (
    <div className={page}>
      <h1 className="mb-5 text-2xl font-bold">Resultados para “{q}”</h1>
      <Grid items={data ?? []} />
    </div>
  )
}

export function Watchlist() {
  const wl = useWatchlist()
  const { data } = useAsync(
    async () => (await Promise.all(wl.ids.map((id) => api.get(id)))).filter(Boolean) as never[],
    [wl.ids.join(',')],
  )
  return (
    <div className={page}>
      <h1 className="mb-5 text-2xl font-bold">Mi lista</h1>
      <Grid items={data ?? []} />
    </div>
  )
}
