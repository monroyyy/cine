import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { getAdminPin, setAdminPin, useAsync, useProfile } from '../hooks'
import { PosterArt } from '../components/Poster'
import { AdminCollections } from '../components/AdminCollections'
import { AdminUpload } from '../components/AdminUpload'
import { AGE_RATINGS, ageRatingStyle, PLATFORMS, type MediaItem } from '../types'

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = rej
    r.readAsDataURL(file)
  })
}

export function AdminList() {
  const { profile, setProfile } = useProfile()
  const [tab, setTab] = useState<'catalog' | 'upload' | 'collections' | 'security'>('catalog')
  const [q, setQ] = useState('')
  const [tick, setTick] = useState(0)
  const [pinDraft, setPinDraft] = useState(getAdminPin)
  const [pinMsg, setPinMsg] = useState('')
  const [scanning, setScanning] = useState(false)
  const { data: items, loading } = useAsync(() => api.listAll(), [tick])
  const { data: collections } = useAsync(() => api.getCollections(), [tick])

  if (!profile.isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 pt-24 text-center">
        <div className="text-4xl">🔒</div>
        <h1 className="text-2xl font-bold">Solo para Administrador</h1>
        <p className="max-w-md text-sm text-white/60">
          Cambia al perfil de Administrador para editar títulos, descripciones, pósters y destacados.
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => setProfile('admin')}
            className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black hover:bg-white/90"
          >
            Activar modo Admin
          </button>
          <Link to="/" className="rounded-full border border-white/15 px-6 py-2.5 text-sm hover:bg-white/10">
            Volver
          </Link>
        </div>
      </div>
    )
  }

  const filtered = (items ?? []).filter((i) => i.title.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-32 sm:px-8 sm:pt-24">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black sm:text-3xl">Panel de Administrador</h1>
          <p className="text-sm text-white/50">Edita metadatos, carátulas, colecciones y seguridad.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tab === 'catalog' && (
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filtrar por título…"
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm outline-none focus:border-white/30"
            />
          )}
          {api.refreshLibrary && (
            <button
              disabled={scanning}
              onClick={async () => {
                setScanning(true)
                try {
                  await api.refreshLibrary?.()
                  setTimeout(() => setTick((t) => t + 1), 2500)
                } finally {
                  setScanning(false)
                }
              }}
              className="rounded-full border border-white/15 px-4 py-2 text-xs text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              {scanning ? 'Escaneando…' : 'Escanear biblioteca'}
            </button>
          )}
          {api.resetOverrides && (
            <button
              onClick={async () => {
                await api.resetOverrides?.()
                setTick((t) => t + 1)
              }}
              className="rounded-full border border-white/15 px-4 py-2 text-xs text-white/70 hover:bg-white/10 hover:text-white"
            >
              Restaurar demo
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            ['catalog', 'Catálogo'],
            ['upload', 'Subir media'],
            ['collections', 'Colecciones'],
            ['security', 'Seguridad'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              tab === k ? 'bg-white text-black' : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'catalog' && (
        <>
          {loading ? (
            <p className="mt-8 text-white/50">Cargando catálogo…</p>
          ) : (
            <div className="mt-6 divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur">
              {filtered.map((it) => (
                <div key={it.id} className="flex flex-wrap items-center gap-4 p-3 sm:p-4">
                  <PosterArt item={it} className="w-12 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-semibold">{it.title}</span>
                      {it.ageRating && (
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${ageRatingStyle(it.ageRating)}`}>
                          {it.ageRating}
                        </span>
                      )}
                      {it.featured && (
                        <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                          Hero
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-white/50">
                      {it.year} · ★ {it.rating.toFixed(1)} · {it.type === 'movie' ? 'Película' : 'Serie'} ·{' '}
                      {it.genres.join(', ')}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      to={`/details/${it.id}`}
                      className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/10"
                    >
                      Ver
                    </Link>
                    <Link
                      to={`/admin/edit/${it.id}`}
                      className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-white/90"
                    >
                      ✎ Editar
                    </Link>
                  </div>
                </div>
              ))}
              {!filtered.length && <p className="p-6 text-center text-sm text-white/50">Sin coincidencias.</p>}
            </div>
          )}
        </>
      )}

      {tab === 'upload' && <AdminUpload onUploaded={() => setTick((t) => t + 1)} />}

      {tab === 'collections' && (
        <AdminCollections
          collections={collections ?? []}
          items={items ?? []}
          onChanged={() => setTick((t) => t + 1)}
        />
      )}

      {tab === 'security' && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur">
          <h2 className="text-base font-bold">Seguridad del perfil Admin</h2>
          <p className="mt-1 text-xs text-white/50">
            Opcional: configura un PIN para pedirlo al cambiar al perfil de Administrador. Déjalo vacío para quitarlo.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value)}
              placeholder="Ej. 1234 (vacío = sin PIN)"
              className="w-56 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm outline-none focus:border-white/30"
            />
            <button
              onClick={() => {
                setAdminPin(pinDraft)
                setPinMsg(pinDraft.trim() ? 'PIN guardado' : 'PIN desactivado')
                setTimeout(() => setPinMsg(''), 2000)
              }}
              className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-white/90"
            >
              Guardar PIN
            </button>
            {pinMsg && <span className="text-xs text-emerald-400">✓ {pinMsg}</span>}
          </div>
        </div>
      )}
    </div>
  )
}

export function AdminEdit() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { profile, setProfile } = useProfile()
  const { data: item, loading } = useAsync(() => api.get(id), [id])

  const [title, setTitle] = useState('')
  const [year, setYear] = useState(2025)
  const [rating, setRating] = useState(7.5)
  const [ageRating, setAgeRating] = useState('PG-13')
  const [runtimeMin, setRuntimeMin] = useState(110)
  const [genres, setGenres] = useState('')
  const [platform, setPlatform] = useState('Netflix')
  const [overview, setOverview] = useState('')
  const [posterUrl, setPosterUrl] = useState('')
  const [backdropUrl, setBackdropUrl] = useState('')
  const [hue, setHue] = useState(200)
  const [featured, setFeatured] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!item) return
    setTitle(item.title)
    setYear(item.year)
    setRating(item.rating)
    setAgeRating(item.ageRating ?? 'PG-13')
    setRuntimeMin(item.runtimeMin ?? 0)
    setGenres(item.genres.join(', '))
    setPlatform(item.platform ?? 'Netflix')
    setOverview(item.overview)
    setPosterUrl(item.posterUrl ?? '')
    setBackdropUrl(item.backdropUrl ?? '')
    setHue(item.hue)
    setFeatured(Boolean(item.featured))
  }, [item])

  if (!profile.isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 pt-24 text-center">
        <h1 className="text-2xl font-bold">Perfil de Administrador requerido</h1>
        <button
          onClick={() => setProfile('admin')}
          className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black"
        >
          Activar modo Admin
        </button>
      </div>
    )
  }

  if (loading) return <div className="px-8 pt-32 text-white/50">Cargando…</div>
  if (!item) return <div className="px-8 pt-32">Título no encontrado.</div>

  const preview: MediaItem = {
    ...item,
    title: title || item.title,
    year,
    rating,
    overview,
    platform,
    posterUrl: posterUrl.trim() || undefined,
    backdropUrl: backdropUrl.trim() || undefined,
    hue,
    featured,
  }

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    await api.update(item.id, {
      title: title.trim() || item.title,
      year: Number(year) || item.year,
      rating: Math.min(10, Math.max(0, Number(rating) || 0)),
      ageRating,
      runtimeMin: item.type === 'movie' ? Number(runtimeMin) || undefined : undefined,
      genres: genres
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean),
      overview: overview.trim(),
      platform,
      posterUrl: posterUrl.trim() || undefined,
      backdropUrl: backdropUrl.trim() || undefined,
      hue: Number(hue) || 0,
      featured,
    })
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const field =
    'mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-sm outline-none focus:border-white/35'

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-32 sm:px-8 sm:pt-24">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => nav('/admin')}
            className="rounded-full border border-white/15 px-4 py-1.5 text-xs hover:bg-white/10"
          >
            ← Catálogo
          </button>
          <h1 className="text-xl font-black sm:text-2xl">Editar: {item.title}</h1>
        </div>
        <Link
          to={`/details/${item.id}`}
          className="rounded-full border border-white/15 px-4 py-1.5 text-xs hover:bg-white/10"
        >
          Ver ficha →
        </Link>
      </div>

      <form onSubmit={onSave} className="grid gap-8 md:grid-cols-[200px_1fr]">
        <div>
          <div className="text-xs font-medium text-white/50">Vista previa del póster</div>
          <PosterArt item={preview} className="mt-2 w-48 shadow-2xl" />
          <label className="mt-4 block text-xs text-white/60">
            Tono de fondo ({hue}°)
            <input
              type="range"
              min={0}
              max={360}
              value={hue}
              onChange={(e) => setHue(Number(e.target.value))}
              className="mt-1 w-full accent-white"
            />
          </label>
        </div>

        <div className="space-y-4">
          <label className="block text-xs text-white/60">
            Título
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} required />
          </label>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="block text-xs text-white/60">
              Año
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className={field}
              />
            </label>
            <label className="block text-xs text-white/60">
              Clasificación
              <select
                value={ageRating}
                onChange={(e) => setAgeRating(e.target.value)}
                className={`${field} bg-[#12121a]`}
              >
                {AGE_RATINGS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-white/60">
              Calificación (0–10)
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className={field}
              />
            </label>
            {item.type === 'movie' && (
              <label className="col-span-2 block text-xs text-white/60 sm:col-span-1">
                Duración (min)
                <input
                  type="number"
                  value={runtimeMin}
                  onChange={(e) => setRuntimeMin(Number(e.target.value))}
                  className={field}
                />
              </label>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs text-white/60">
              Plataforma
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#12121a] px-3.5 py-2 text-sm text-white outline-none focus:border-white/35"
              >
                {PLATFORMS.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.icon} {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-white/60">
              Géneros (separados por coma)
              <input value={genres} onChange={(e) => setGenres(e.target.value)} className={field} />
            </label>
          </div>

          <label className="block text-xs text-white/60">
            Descripción / Sinopsis
            <textarea
              rows={4}
              value={overview}
              onChange={(e) => setOverview(e.target.value)}
              className={field}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="text-xs text-white/60">
              <label className="block">
                Imagen de póster (URL o archivo)
                <input
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                  placeholder="https://… o sube una imagen"
                  className={field}
                />
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (f) setPosterUrl(await readFileAsDataUrl(f))
                }}
                className="mt-2 block w-full text-xs text-white/50 file:mr-2 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1 file:text-xs file:text-white hover:file:bg-white/20"
              />
            </div>

            <div className="text-xs text-white/60">
              <label className="block">
                Imagen de fondo / Backdrop (URL o archivo)
                <input
                  value={backdropUrl}
                  onChange={(e) => setBackdropUrl(e.target.value)}
                  placeholder="https://… o sube una imagen"
                  className={field}
                />
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (f) setBackdropUrl(await readFileAsDataUrl(f))
                }}
                className="mt-2 block w-full text-xs text-white/50 file:mr-2 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1 file:text-xs file:text-white hover:file:bg-white/20"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="h-4 w-4 accent-white"
            />
            Destacar en el carrusel principal (Hero)
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black hover:bg-white/90 disabled:opacity-50"
            >
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
            {saved && <span className="text-sm text-emerald-400">✓ Cambios guardados</span>}
          </div>
        </div>
      </form>
    </div>
  )
}
