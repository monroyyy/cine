import { useMemo, useState } from 'react'
import { api } from '../api'
import { isAllowedForProfile, useAsync, useProfile, useWatchlist } from '../hooks'
import { Hero } from '../components/Hero'
import { PosterRow, SkeletonRow, TopTenRow } from '../components/Poster'
import { CollectionChips } from '../components/CollectionChips'
import { ContinueRow, readContinueEntries } from '../components/ContinueRow'

export default function Home() {
  const [col, setCol] = useState('all')
  const wl = useWatchlist()
  const { profile } = useProfile()
  const f = useAsync(() => api.getFeatured(), [])
  const s = useAsync(() => api.getShelves(), [])
  const all = useAsync(() => api.listAll(), [])
  const cols = useAsync(() => api.getCollections(), [])
  const sel = useAsync(() => api.inCollection(col), [col])
  const active = cols.data?.find((c) => c.id === col)

  const allow = (list?: typeof all.data) => (list ?? []).filter((i) => isAllowedForProfile(i, profile))
  const safeAll = useMemo(() => allow(all.data), [all.data, profile])
  const safeFeatured = useMemo(() => {
    const base = allow(f.data)
    return base.length ? base : safeAll.slice(0, 5)
  }, [f.data, safeAll, profile])
  const safeSel = useMemo(() => allow(sel.data), [sel.data, profile])
  const safeShelves = useMemo(
    () =>
      (s.data ?? [])
        .map((sh) => ({ ...sh, items: allow(sh.items) }))
        .filter((sh) => sh.items.length >= 2),
    [s.data, profile],
  )

  const topShelf = safeShelves.find((sh) => sh.title === 'Mejor valoradas')
  const otherShelves = safeShelves.filter((sh) => sh.title !== 'Mejor valoradas')

  // Nivel 1: En tu lista (Mi lista)
  const watchlistItems = useMemo(() => {
    if (!safeAll.length || !wl.ids.length) return []
    const set = new Set(wl.ids)
    return safeAll.filter((i) => set.has(i.id))
  }, [safeAll, wl.ids])

  // Nivel 1: Porque viste [último título reproducido]
  const becauseYouWatched = useMemo(() => {
    if (!safeAll.length) return null
    const recent = readContinueEntries()[0]
    if (!recent) return null
    const base = safeAll.find((i) => i.id === recent.itemId)
    if (!base || !base.genres.length) return null
    const baseGenres = new Set(base.genres.map((g) => g.toLowerCase()))
    const baseHorror = baseGenres.has('terror') || baseGenres.has('horror')
    const recs = safeAll
      .filter((m) => m.id !== base.id)
      .map((m) => {
        const ml = m.genres.map((g) => g.toLowerCase())
        if ((ml.includes('terror') || ml.includes('horror')) && !baseHorror) return { m, score: 0 }
        return { m, score: ml.filter((g) => baseGenres.has(g)).length }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || b.m.rating - a.m.rating)
      .map((x) => x.m)
    if (recs.length < 2) return null
    return { title: `Porque viste ${base.title}`, items: recs }
  }, [safeAll])

  return (
    <>
      {f.data ? <Hero items={safeFeatured} /> : <div className="skeleton h-[78vh] min-h-[520px]" />}
      <div className="px-4 pb-16 sm:px-8">
        <ContinueRow />
        {cols.data && (
          <section className="mt-8">
            <h2 className="mb-2 border-l-2 border-white/80 pl-3 text-xl font-bold">Plataformas</h2>
            <CollectionChips collections={cols.data} active={col} onSelect={setCol} />
          </section>
        )}
        {sel.data ? (
          <div key={col} className="animate-fade-up">
            <PosterRow title={active?.name ?? 'Colección'} items={safeSel} />
          </div>
        ) : (
          <SkeletonRow />
        )}
        {topShelf && <TopTenRow title="Top 10 en HomeCine" items={topShelf.items} />}
        {watchlistItems.length > 0 && <PosterRow title="En tu lista" items={watchlistItems} />}
        {becauseYouWatched && <PosterRow title={becauseYouWatched.title} items={becauseYouWatched.items} />}
        {s.data ? otherShelves.map((sh) => <PosterRow key={sh.title} {...sh} />) : <SkeletonRow />}
      </div>
    </>
  )
}
