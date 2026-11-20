import { useState } from 'react'
import { api } from '../api'
import { useAsync } from '../hooks'
import { Hero } from '../components/Hero'
import { PosterRow, SkeletonRow } from '../components/Poster'
import { CollectionChips } from '../components/CollectionChips'
import { ContinueRow } from '../components/ContinueRow'

export default function Home() {
  const [col, setCol] = useState('all')
  const f = useAsync(() => api.getFeatured(), [])
  const s = useAsync(() => api.getShelves(), [])
  const cols = useAsync(() => api.getCollections(), [])
  const sel = useAsync(() => api.inCollection(col), [col])
  const active = cols.data?.find((c) => c.id === col)

  return (
    <>
      {f.data ? <Hero items={f.data} /> : <div className="skeleton h-[70vh] min-h-[420px]" />}
      <div className="px-4 pb-12 sm:px-8">
        <ContinueRow />
        {cols.data && (
          <section className="mt-6">
            <h2 className="mb-2 border-l-2 border-white/80 pl-3 text-xl font-bold">Plataformas</h2>
            <CollectionChips collections={cols.data} active={col} onSelect={setCol} />
          </section>
        )}
        {sel.data ? (
          <div key={col} className="animate-fade-up">
            <PosterRow title={active?.name ?? 'Colección'} items={sel.data} />
          </div>
        ) : (
          <SkeletonRow />
        )}
        {s.data ? s.data.map((sh) => <PosterRow key={sh.title} {...sh} />) : <SkeletonRow />}
      </div>
    </>
  )
}
