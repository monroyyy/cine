import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAsync, useProfile, useWatchlist } from '../hooks'
import { PosterArt, PosterRow } from '../components/Poster'

export default function Details() {
  const { id = '' } = useParams()
  const { data: it, loading } = useAsync(() => api.get(id), [id])
  const wl = useWatchlist()
  const { profile } = useProfile()
  const [season, setSeason] = useState(0)
  const similar = useAsync(async () => {
    if (!it) return []
    const all = await api.list(it.type)
    return all.filter((o) => o.id !== id && o.genres.some((g) => it.genres.includes(g)))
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
          <div className="mb-4 flex gap-2">
            {it.seasons.map((s, n) => (
              <button
                key={s.number}
                onClick={() => setSeason(n)}
                className={`rounded-md px-3 py-1 text-sm ${n === season ? 'bg-white/15' : 'bg-white/5 text-white/60'}`}
              >
                Temporada {s.number}
              </button>
            ))}
          </div>
          <ul className="divide-y divide-white/5 rounded-xl border border-white/10 bg-white/[0.03]">
            {(it.seasons[season] ?? it.seasons[0]).episodes.map((e) => (
              <li key={e.id}>
                <Link to={`/watch/${e.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-white/5">
                  <span className="w-6 text-white/40">{e.number}</span>
                  <span className="flex-1">{e.title}</span>
                  <span className="text-xs text-white/40">{e.runtimeMin} min</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {similar.data && similar.data.length > 0 && (
        <PosterRow title="Más como esto" items={similar.data} />
      )}
    </div>
  )
}
