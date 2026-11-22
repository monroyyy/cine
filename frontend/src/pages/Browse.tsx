import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { isAllowedForProfile, useAsync, useProfile, useWatchlist } from '../hooks'
import { Grid, PosterCard } from '../components/Poster'
import { readContinueEntries } from '../components/ContinueRow'
import { PLATFORMS, ageRatingStyle, getPlatformDef, type MediaItem, type MediaType } from '../types'

const page = 'px-4 pb-16 pt-28 sm:px-8 lg:px-12 sm:pt-24'
type SortKey = 'recent' | 'rating' | 'az'
type OpenMenu = 'genre' | 'platform' | 'rating' | null

function ChevronDown({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function FeaturedWideCard({ item, delayMs }: { item: MediaItem; delayMs: number }) {
  const bg = item.backdropUrl ?? item.posterUrl
  const pDef = getPlatformDef(item.platform)
  return (
    <Link
      to={`/details/${item.id}`}
      style={{ animationDelay: `${delayMs}ms` }}
      className="group animate-fade-up relative block aspect-video overflow-hidden rounded-2xl border border-white/10 bg-[#101018] shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-all duration-300 hover:-translate-y-1 hover:border-white/30 hover:shadow-[0_20px_44px_rgba(0,0,0,0.75)] active:scale-[0.985]"
    >
      <div
        className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-105"
        style={
          bg
            ? { backgroundImage: `url(${bg})`, backgroundSize: 'cover', backgroundPosition: 'center 25%' }
            : { backgroundImage: `linear-gradient(135deg, hsl(${item.hue} 55% 28%), #090910)` }
        }
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/35 to-black/15 transition-opacity duration-300 group-hover:via-black/25" />

      {/* Top badges */}
      <span className="absolute left-3 top-3 rounded-md bg-black/65 px-2 py-0.5 text-xs font-semibold text-amber-300 backdrop-blur-md">
        ★ {item.rating.toFixed(1)}
      </span>
      {pDef?.logo && (
        <span className="absolute right-3 top-3 flex h-6 items-center rounded-md border border-white/15 bg-black/65 px-2 backdrop-blur-md">
          <img src={pDef.logo} alt={pDef.name} className="max-h-3.5 w-auto max-w-[54px] object-contain" />
        </span>
      )}

      {/* Play button on hover */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="flex h-12 w-12 scale-90 items-center justify-center rounded-full border border-white/40 bg-black/55 pl-0.5 text-base text-white opacity-0 backdrop-blur-md transition-all duration-300 group-hover:scale-100 group-hover:bg-white group-hover:text-black group-hover:opacity-100">
          ▶
        </span>
      </div>

      {/* Bottom info */}
      <div className="absolute inset-x-0 bottom-0 p-4">
        <div className="truncate text-base font-extrabold tracking-tight text-white drop-shadow">{item.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/70">
          <span>{item.year}</span>
          {item.ageRating && (
            <span className={`rounded border px-1.5 py-px text-[10px] font-bold leading-tight ${ageRatingStyle(item.ageRating)}`}>
              {item.ageRating}
            </span>
          )}
          {item.genres.length > 0 && (
            <>
              <span className="text-white/30">·</span>
              <span className="truncate">{item.genres.slice(0, 2).join(' · ')}</span>
            </>
          )}
        </div>
      </div>
    </Link>
  )
}

export function Browse({ type }: { type: MediaType }) {
  const { profile } = useProfile()
  const { data: rawData, loading } = useAsync(() => api.list(type), [type])
  const data = useMemo(() => (rawData ?? []).filter((i) => isAllowedForProfile(i, profile)), [rawData, profile])
  const [platform, setPlatform] = useState('Todas')
  const [genre, setGenre] = useState('Todos')
  const [ageRating, setAgeRating] = useState('Todas')
  const [sort, setSort] = useState<SortKey>('recent')
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null)
  const menuWrap = useRef<HTMLDivElement>(null)

  // Reinicia filtros al cambiar entre Películas y Series
  useEffect(() => {
    setPlatform('Todas')
    setGenre('Todos')
    setAgeRating('Todas')
    setSort('recent')
    setOpenMenu(null)
  }, [type])

  // Cierra menús al hacer clic fuera o presionar Escape
  useEffect(() => {
    if (!openMenu) return
    const onDown = (e: MouseEvent) => {
      if (menuWrap.current && !menuWrap.current.contains(e.target as Node)) setOpenMenu(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [openMenu])

  const platforms = useMemo(() => {
    const present = new Set<string>()
    for (const it of data ?? []) if (it.platform) present.add(it.platform)
    const ordered = PLATFORMS.map((p) => p.name).filter((n) => present.has(n))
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

  const ratings = useMemo(() => {
    const order = type === 'movie' ? ['G', 'PG', 'PG-13', 'R'] : ['TV-G', 'TV-PG', 'TV-14', 'TV-MA']
    const present = new Set((data ?? []).map((i) => i.ageRating).filter(Boolean))
    return ['Todas', ...order.filter((r) => present.has(r))]
  }, [data, type])

  const filtered = useMemo(() => {
    const list = (data ?? []).filter(
      (it) =>
        (platform === 'Todas' || it.platform === platform) &&
        (genre === 'Todos' || it.genres.includes(genre)) &&
        (ageRating === 'Todas' || it.ageRating === ageRating),
    )
    return [...list].sort((a, b) => {
      if (sort === 'rating') return b.rating - a.rating
      if (sort === 'az') return a.title.localeCompare(b.title, 'es')
      return b.year - a.year || b.rating - a.rating
    })
  }, [data, platform, genre, ageRating, sort])

  const featured = useMemo(() => {
    if (!data || data.length < 3) return []
    return [...data].sort((a, b) => b.rating - a.rating || b.year - a.year).slice(0, 3)
  }, [data])

  const hasFilters = platform !== 'Todas' || genre !== 'Todos' || ageRating !== 'Todas'
  const clearAll = () => {
    setPlatform('Todas')
    setGenre('Todos')
    setAgeRating('Todas')
    setSort('recent')
    setOpenMenu(null)
  }

  const dropCls = (active: boolean) =>
    `inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold backdrop-blur-md transition-all duration-200 active:scale-95 ${
      active
        ? 'border-white/70 bg-white text-black shadow-[0_6px_20px_rgba(255,255,255,0.2)]'
        : 'border-white/15 bg-white/[0.06] text-white/85 hover:border-white/35 hover:bg-white/[0.12] hover:text-white'
    }`

  const filterKey = `${type}-${platform}-${genre}-${ageRating}-${sort}`

  return (
    <div className={page}>
      {/* Cabecera estilo Netflix Hub: título + menús desplegables de cristal + ordenamiento segmentado */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div ref={menuWrap} className="relative flex flex-wrap items-center gap-3">
          <div className="mr-2 flex items-baseline gap-2.5">
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              {type === 'movie' ? 'Películas' : 'Series'}
            </h1>
            {!loading && (
              <span className="text-xs font-medium text-white/40">
                {filtered.length} {filtered.length === 1 ? 'título' : 'títulos'}
              </span>
            )}
          </div>

          {/* Menú Géneros */}
          {genres.length > 2 && (
            <div className="relative">
              <button
                onClick={() => setOpenMenu((m) => (m === 'genre' ? null : 'genre'))}
                className={dropCls(genre !== 'Todos' || openMenu === 'genre')}
              >
                <span>{genre === 'Todos' ? 'Géneros' : genre}</span>
                <ChevronDown open={openMenu === 'genre'} />
              </button>
              {openMenu === 'genre' && (
                <div className="animate-fade-up absolute left-0 top-12 z-40 grid w-[min(90vw,360px)] grid-cols-2 gap-1 rounded-2xl border border-white/15 bg-[#0d0d14]/95 p-2.5 text-xs shadow-[0_24px_60px_rgba(0,0,0,0.85)] backdrop-blur-xl">
                  {genres.map((g) => {
                    const on = g === genre
                    return (
                      <button
                        key={g}
                        onClick={() => {
                          setGenre(g)
                          setOpenMenu(null)
                        }}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-left transition ${
                          on ? 'bg-white font-semibold text-black' : 'text-white/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className="truncate">{g}</span>
                        {on && <span>✓</span>}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Menú Plataformas */}
          {platforms.length > 2 && (
            <div className="relative">
              <button
                onClick={() => setOpenMenu((m) => (m === 'platform' ? null : 'platform'))}
                className={dropCls(platform !== 'Todas' || openMenu === 'platform')}
              >
                <span>{platform === 'Todas' ? 'Plataformas' : platform}</span>
                <ChevronDown open={openMenu === 'platform'} />
              </button>
              {openMenu === 'platform' && (
                <div className="animate-fade-up absolute left-0 top-12 z-40 w-56 space-y-1 rounded-2xl border border-white/15 bg-[#0d0d14]/95 p-2 text-xs shadow-[0_24px_60px_rgba(0,0,0,0.85)] backdrop-blur-xl">
                  {platforms.map((p) => {
                    const on = p === platform
                    const def = getPlatformDef(p)
                    return (
                      <button
                        key={p}
                        onClick={() => {
                          setPlatform(p)
                          setGenre('Todos')
                          setOpenMenu(null)
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition ${
                          on ? 'bg-white font-semibold text-black' : 'text-white/85 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          {def?.logo ? (
                            <img
                              src={def.logo}
                              alt={p}
                              className={`max-h-3.5 w-auto max-w-[64px] object-contain ${on ? 'brightness-0' : ''}`}
                            />
                          ) : (
                            <span>{p}</span>
                          )}
                        </span>
                        {on && <span>✓</span>}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Menú Clasificación MPAA / TV */}
          {ratings.length > 2 && (
            <div className="relative">
              <button
                onClick={() => setOpenMenu((m) => (m === 'rating' ? null : 'rating'))}
                className={dropCls(ageRating !== 'Todas' || openMenu === 'rating')}
              >
                <span>{ageRating === 'Todas' ? 'Clasificación' : ageRating}</span>
                <ChevronDown open={openMenu === 'rating'} />
              </button>
              {openMenu === 'rating' && (
                <div className="animate-fade-up absolute left-0 top-12 z-40 w-44 space-y-1 rounded-2xl border border-white/15 bg-[#0d0d14]/95 p-2 text-xs shadow-[0_24px_60px_rgba(0,0,0,0.85)] backdrop-blur-xl">
                  {ratings.map((r) => {
                    const on = r === ageRating
                    return (
                      <button
                        key={r}
                        onClick={() => {
                          setAgeRating(r)
                          setOpenMenu(null)
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition ${
                          on ? 'bg-white font-semibold text-black' : 'text-white/85 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span>{r}</span>
                        {on && <span>✓</span>}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Limpiar filtros */}
          {hasFilters && (
            <button
              onClick={clearAll}
              className="animate-fade rounded-full px-3 py-1.5 text-xs font-medium text-white/55 transition hover:bg-white/10 hover:text-white"
            >
              ✕ Limpiar
            </button>
          )}
        </div>

        {/* Control segmentado de ordenamiento (sin <select> nativo) */}
        <div className="inline-flex items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.05] p-1 backdrop-blur-md">
          {(
            [
              ['recent', 'Recientes'],
              ['rating', 'Top'],
              ['az', 'A – Z'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setSort(k)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                sort === k
                  ? 'bg-white text-black shadow-[0_2px_10px_rgba(255,255,255,0.22)]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Fila destacada 16:9 cuando no hay filtros activos */}
      {!hasFilters && sort === 'recent' && featured.length === 3 && (
        <section className="mb-10">
          <h2 className="mb-4 border-l-2 border-white/80 pl-3 text-lg font-bold tracking-tight">
            Destacadas de la semana
          </h2>
          <div className="grid gap-5 md:grid-cols-3">
            {featured.map((item, idx) => (
              <FeaturedWideCard key={item.id} item={item} delayMs={idx * 70} />
            ))}
          </div>
        </section>
      )}

      {/* Catálogo completo espaciado */}
      <section>
        {!hasFilters && sort === 'recent' && featured.length === 3 && (
          <h2 className="mb-5 border-l-2 border-white/80 pl-3 text-lg font-bold tracking-tight">
            Todo el catálogo
          </h2>
        )}
        {loading ? (
          <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i}>
                <div className="skeleton aspect-[2/3] rounded-xl" />
                <div className="skeleton mt-2 h-4 w-3/4 rounded" />
              </div>
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div key={filterKey}>
            <Grid items={filtered} />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.02] py-16 text-center">
            <p className="text-sm text-white/60">No hay títulos con estos filtros.</p>
            <button
              onClick={clearAll}
              className="mt-4 rounded-full bg-white px-5 py-2 text-xs font-bold text-black transition hover:bg-white/90"
            >
              Ver todo el catálogo
            </button>
          </div>
        )}
      </section>
    </div>
  )
}

export function Search() {
  const [sp] = useSearchParams()
  const q = sp.get('q') ?? ''
  const { profile } = useProfile()
  const { data: raw, loading } = useAsync(() => api.search(q), [q])
  const data = useMemo(() => (raw ?? []).filter((i) => isAllowedForProfile(i, profile)), [raw, profile])
  return (
    <div className={page}>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Resultados para “{q}”</h1>
          {!loading && (
            <p className="mt-1 text-xs text-white/45">
              {(data ?? []).length} {(data ?? []).length === 1 ? 'resultado encontrado' : 'resultados encontrados'}
            </p>
          )}
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white/85 transition hover:border-white/35 hover:bg-white/15 hover:text-white"
        >
          ← Volver al inicio
        </Link>
      </div>
      <Grid items={data ?? []} />
    </div>
  )
}

export function Watchlist() {
  const wl = useWatchlist()
  const [tab, setTab] = useState<'all' | 'movie' | 'show'>('all')
  const [sort, setSort] = useState<'added' | 'rating' | 'az'>('added')
  const { data: all, loading } = useAsync(() => api.listAll(), [])

  const savedItems = useMemo(() => {
    if (!all) return []
    const byId = new Map(all.map((i) => [i.id, i]))
    // Respeta el orden de guardado (más reciente primero)
    return [...wl.ids]
      .reverse()
      .map((id) => byId.get(id))
      .filter((x): x is MediaItem => Boolean(x))
  }, [all, wl.ids])

  const filtered = useMemo(() => {
    const list = savedItems.filter((it) => tab === 'all' || it.type === tab)
    if (sort === 'rating') return [...list].sort((a, b) => b.rating - a.rating)
    if (sort === 'az') return [...list].sort((a, b) => a.title.localeCompare(b.title, 'es'))
    return list
  }, [savedItems, tab, sort])

  // Sugerencias personalizadas basadas en Mi lista + Continuar viendo
  const suggestions = useMemo(() => {
    if (!all?.length) return []
    const savedSet = new Set(wl.ids)
    const watchedIds = readContinueEntries().map((e) => e.itemId)
    const seedItems = [
      ...savedItems,
      ...watchedIds.map((id) => all.find((i) => i.id === id)).filter((x): x is MediaItem => Boolean(x)),
    ]

    const candidates = all.filter((i) => !savedSet.has(i.id))
    if (!seedItems.length) {
      return [...candidates].sort((a, b) => b.rating - a.rating).slice(0, 6)
    }

    const genreWeights = new Map<string, number>()
    const platformWeights = new Map<string, number>()
    let wantsHorror = false
    for (const s of seedItems) {
      for (const g of s.genres) {
        const gl = g.toLowerCase()
        if (gl === 'terror' || gl === 'horror') wantsHorror = true
        genreWeights.set(gl, (genreWeights.get(gl) ?? 0) + 1)
      }
      if (s.platform) platformWeights.set(s.platform, (platformWeights.get(s.platform) ?? 0) + 1)
    }

    return candidates
      .map((m) => {
        const mGenres = m.genres.map((g) => g.toLowerCase())
        const isHorror = mGenres.includes('terror') || mGenres.includes('horror')
        if (isHorror && !wantsHorror) return { m, score: -10 }
        let score = 0
        for (const g of mGenres) score += (genreWeights.get(g) ?? 0) * 2
        if (m.platform) score += (platformWeights.get(m.platform) ?? 0) * 0.8
        score += m.rating * 0.18
        return { m, score }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.m)
  }, [all, wl.ids, savedItems])

  return (
    <div className={page}>
      {/* Cabecera limpia con botón volver al inicio, pestañas y ordenamiento */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div className="flex flex-wrap items-center gap-3.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-white/80 transition hover:border-white/35 hover:bg-white/15 hover:text-white active:scale-95"
          >
            ← Inicio
          </Link>
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Mi lista</h1>
            <span className="text-xs font-medium text-white/40">
              {savedItems.length} {savedItems.length === 1 ? 'guardado' : 'guardados'}
            </span>
          </div>
        </div>

        {savedItems.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.05] p-1">
              {(
                [
                  ['all', 'Todo'],
                  ['movie', 'Películas'],
                  ['show', 'Series'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    tab === k ? 'bg-white text-black shadow-[0_2px_10px_rgba(255,255,255,0.22)]' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.05] p-1">
              {(
                [
                  ['added', 'Recientes'],
                  ['rating', 'Top'],
                  ['az', 'A – Z'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setSort(k)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    sort === k ? 'bg-white text-black shadow-[0_2px_10px_rgba(255,255,255,0.22)]' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Contenido guardado con botón rápido para quitar */}
      {loading ? (
        <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i}>
              <div className="skeleton aspect-[2/3] rounded-xl" />
              <div className="skeleton mt-2 h-4 w-3/4 rounded" />
            </div>
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              className="group/wl animate-fade-up relative"
              style={{ animationDelay: `${Math.min(idx, 12) * 35}ms` }}
            >
              <PosterCard item={item} fluid />
              <button
                type="button"
                aria-label={`Quitar ${item.title} de Mi lista`}
                title="Quitar de Mi lista"
                onClick={(e) => {
                  e.preventDefault()
                  wl.toggle(item.id)
                }}
                className="absolute right-2.5 top-10 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/75 text-xs font-bold text-white/85 opacity-0 backdrop-blur-md transition-all duration-200 hover:scale-110 hover:border-rose-400/60 hover:bg-rose-500/85 hover:text-white group-hover/wl:opacity-100"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="animate-fade-up flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-white/[0.02] px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] text-2xl">
            ✦
          </div>
          <h2 className="mt-4 text-lg font-bold text-white">
            {savedItems.length === 0 ? 'Tu lista está vacía' : 'No hay títulos en esta pestaña'}
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-white/55">
            {savedItems.length === 0
              ? 'Guarda películas y series con el botón + para tenerlas siempre a la mano y recibir recomendaciones personalizadas.'
              : 'Cambia de pestaña o agrega más títulos desde el catálogo.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <Link
              to="/"
              className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-black transition hover:scale-105 hover:bg-white/90"
            >
              Explorar inicio
            </Link>
            <Link
              to="/movies"
              className="rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Ver películas
            </Link>
          </div>
        </div>
      )}

      {/* Sugerencias personalizadas según Mi lista y lo que ves */}
      {suggestions.length > 0 && (
        <section className="mt-14">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="border-l-2 border-sky-400 pl-3 text-xl font-bold tracking-tight">
                {savedItems.length > 0 ? 'Sugerencias según tu lista y lo que ves' : 'Recomendadas para empezar tu lista'}
              </h2>
              <p className="mt-1 pl-3.5 text-xs text-white/45">
                Haz clic en <span className="font-semibold text-white/80">＋</span> para agregar al instante.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {suggestions.map((item, idx) => (
              <div
                key={item.id}
                className="group/sug animate-fade-up relative"
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                <PosterCard item={item} fluid />
                <button
                  type="button"
                  aria-label={`Agregar ${item.title} a Mi lista`}
                  title="Agregar a Mi lista"
                  onClick={(e) => {
                    e.preventDefault()
                    wl.toggle(item.id)
                  }}
                  className="absolute right-2.5 top-10 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black/75 text-sm font-bold text-white opacity-0 backdrop-blur-md transition-all duration-200 hover:scale-110 hover:bg-white hover:text-black group-hover/sug:opacity-100"
                >
                  ＋
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
