import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAsync, useProfile, useWatchlist } from '../hooks'
import { PosterArt, PosterRow } from '../components/Poster'
import { ageRatingStyle } from '../types'

export default function Details() {
  const { id = '' } = useParams()
  const { data: it, loading } = useAsync(() => api.get(id), [id])
  const wl = useWatchlist()
  const { profile } = useProfile()
  const [season, setSeason] = useState(0)
  const similar = useAsync(async () => {
    if (!it) return []
    const all = await api.list(it.type)
    const curSet = new Set(it.genres.map((g) => g.toLowerCase()))
    const curHorror = curSet.has('terror') || curSet.has('horror')
    const curMature = it.ageRating === 'R' || it.ageRating === 'TV-MA'
    return all
      .filter((o) => {
        if (o.id === id) return false
        const oSet = new Set(o.genres.map((g) => g.toLowerCase()))
        const oHorror = oSet.has('terror') || oSet.has('horror')
        if (oHorror && !curHorror) return false
        if ((o.ageRating === 'R' || o.ageRating === 'TV-MA') && !curMature) return false
        return o.genres.some((g) => curSet.has(g.toLowerCase()))
      })
      .sort((a, b) => {
        const score = (x: typeof a) => {
          const s = new Set(x.genres.map((g) => g.toLowerCase()))
          let shared = 0
          for (const g of s) if (curSet.has(g)) shared++
          const union = new Set([...curSet, ...s]).size || 1
          return (shared / union) * 5 + (x.ageRating === it.ageRating ? 1.5 : 0) + x.rating * 0.1
        }
        return score(b) - score(a)
      })
  }, [id, it?.id])

  if (loading) return <div className="px-8 pt-28 text-white/50">Cargando…</div>
  if (!it) return <div className="px-8 pt-28">No encontrado.</div>

  const dur = it.runtimeMin ? `${Math.floor(it.runtimeMin / 60)}h ${it.runtimeMin % 60}m` : ''
  const firstEp = it.seasons?.[0]?.episodes?.[0]?.id
  return (
    <div
      className="relative min-h-screen px-4 pb-16 pt-32 sm:px-8 sm:pt-24"
      style={{
        backgroundImage: it.backdropUrl
          ? `linear-gradient(to bottom, rgba(7,7,11,0.45) 0%, rgba(7,7,11,0.85) 55%, #07070b 100%), url(${it.backdropUrl})`
          : `radial-gradient(ellipse at 80% 0%, hsl(${it.hue} 45% 22%), #07070b 65%)`,
        backgroundSize: 'cover',
        backgroundPosition: 'center top',
      }}
    >
      <div className="flex flex-col gap-8 sm:flex-row">
        <PosterArt item={it} className="w-52 shrink-0 shadow-2xl" />
        <div className="max-w-2xl">
          <h1 className="text-4xl font-black">{it.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-white/60">
            <span className="rounded bg-white/10 px-2 py-0.5 text-white">★ {it.rating.toFixed(1)}</span>
            {it.ageRating && (
              <span className={`rounded border px-2 py-0.5 text-xs font-bold ${ageRatingStyle(it.ageRating)}`}>
                {it.ageRating}
              </span>
            )}
            {it.platform && (
              <span className="rounded border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">
                {it.platform}
              </span>
            )}
            <span>{it.year}</span>
            {dur && <span>{dur}</span>}
            <span>{it.type === 'movie' ? 'Película' : 'Serie'}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {it.genres.map((g) => (
              <span key={g} className="rounded-full border border-white/10 bg-white/5 px-3 py-0.5 text-xs text-white/70">
                {g}
              </span>
            ))}
          </div>
          {it.contentAdvisory && (
            <p className="mt-2.5 text-xs text-white/45">{it.contentAdvisory}</p>
          )}
          <p className="mt-4 text-white/70">{it.overview}</p>
          <div className="mt-6 flex gap-3">
            <Link
              to={`/watch/${it.type === 'movie' ? it.id : firstEp}`}
              className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black hover:bg-white/85"
            >
              ▶ Ver ahora
            </Link>
            <button
              onClick={() => wl.toggle(it.id)}
              className="rounded-full border border-white/15 bg-black/40 px-6 py-2.5 text-sm font-semibold hover:bg-white/10"
            >
              {wl.has(it.id) ? '✓ En mi lista' : '＋ Mi lista'}
            </button>
            {profile.isAdmin && (
              <Link
                to={`/admin/edit/${it.id}`}
                className="rounded-full border border-white/15 bg-white/10 px-5 py-2.5 text-sm font-semibold hover:bg-white/20"
              >
                ✎ Editar
              </Link>
            )}
          </div>
        </div>
      </div>

      {it.seasons && it.seasons.length > 0 && (
        <section className="mt-12">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="border-l-2 border-white/80 pl-3 text-xl font-bold">Episodios</h2>
            <div className="flex flex-wrap gap-2">
              {it.seasons.map((s, n) => (
                <button
                  key={s.number}
                  onClick={() => setSeason(n)}
                  className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all ${
                    n === season
                      ? 'border-white/60 bg-white text-black shadow-lg'
                      : 'border-white/15 bg-white/5 text-white/70 hover:border-white/30 hover:text-white'
                  }`}
                >
                  Temporada {s.number}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {(it.seasons[season] ?? it.seasons[0]).episodes.map((e) => {
              const t = Number(localStorage.getItem('homecine:progress:' + e.id) ?? 0)
              const d = Number(localStorage.getItem('homecine:dur:' + e.id) ?? 0)
              const pct = d > 0 && t > 5 ? Math.min(100, Math.round((t / d) * 100)) : 0
              return (
                <Link
                  key={e.id}
                  to={`/watch/${e.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#12121a]/85 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-white/30 hover:bg-[#181824] hover:shadow-[0_14px_34px_rgba(0,0,0,0.65)]"
                >
                  {/* Miniatura 16:9 estilo Netflix */}
                  <div
                    className="relative aspect-video w-full overflow-hidden bg-black/60"
                    style={
                      e.thumbUrl
                        ? { backgroundImage: `url(${e.thumbUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                        : {
                            backgroundImage: `linear-gradient(135deg, hsl(${it.hue} 45% 24%), #0b0b12)`,
                          }
                    }
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 transition-opacity duration-300 group-hover:from-black/50" />
                    {/* Botón Play central al pasar el cursor */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-12 w-12 scale-90 items-center justify-center rounded-full border border-white/40 bg-black/60 pl-0.5 text-lg text-white opacity-0 backdrop-blur-md transition-all duration-300 group-hover:scale-100 group-hover:bg-white group-hover:text-black group-hover:opacity-100">
                        ▶
                      </span>
                    </div>
                    {/* Número de episodio y duración */}
                    <span className="absolute left-2.5 top-2.5 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white/90 backdrop-blur-sm">
                      E{String(e.number).padStart(2, '0')}
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-medium text-white/85 backdrop-blur-sm">
                      {e.runtimeMin} min
                    </span>
                    {pct > 0 && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                        <div className="h-full bg-red-500" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </div>

                  {/* Información del episodio */}
                  <div className="flex flex-1 flex-col p-3.5">
                    <div className="line-clamp-1 text-sm font-bold text-white group-hover:text-white">
                      {e.number}. {e.title}
                    </div>
                    {e.overview && (
                      <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-white/60">{e.overview}</p>
                    )}
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {similar.data && similar.data.length > 0 && (
        <PosterRow title="Más como esto" items={similar.data} />
      )}
    </div>
  )
}
