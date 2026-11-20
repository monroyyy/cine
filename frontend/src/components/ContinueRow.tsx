import { api } from '../api'
import { useAsync } from '../hooks'
import { PosterCard } from './Poster'

interface Entry {
  watchId: string
  itemId: string
  progress: number
}

/** Lee el progreso guardado (luego vendrá de las sesiones de Jellyfin). */
function readEntries(): Entry[] {
  const out: Entry[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i) ?? ''
    if (!k.startsWith('homecine:progress:')) continue
    const watchId = k.slice('homecine:progress:'.length)
    const t = Number(localStorage.getItem(k))
    const d = Number(localStorage.getItem('homecine:dur:' + watchId))
    if (t > 5 && d > 0 && t / d < 0.95) {
      // los episodios son "<serie>-sXeY"
      out.push({ watchId, itemId: watchId.split('-s')[0], progress: t / d })
    }
  }
  return out
}

export function ContinueRow() {
  const { data } = useAsync(async () => {
    const entries = readEntries()
    const items = await Promise.all(
      entries.map(async (e) => {
        try {
          return await api.get(e.itemId)
        } catch {
          // Limpia IDs obsoletos de localStorage para no disparar 404 en cada carga
          localStorage.removeItem('homecine:progress:' + e.watchId)
          localStorage.removeItem('homecine:dur:' + e.watchId)
          return undefined
        }
      }),
    )
    return entries.flatMap((e, i) => (items[i] ? [{ ...e, item: items[i]! }] : []))
  }, [])
  if (!data?.length) return null
  return (
    <section className="mt-6">
      <h2 className="mb-3 border-l-2 border-white/80 pl-3 text-xl font-bold">Continuar viendo</h2>
      <div className="no-scrollbar -mx-2 flex gap-4 overflow-x-auto px-2 py-3">
        {data.map((e) => (
          <PosterCard key={e.watchId} item={e.item} progress={e.progress} to={`/watch/${e.watchId}`} />
        ))}
      </div>
    </section>
  )
}
