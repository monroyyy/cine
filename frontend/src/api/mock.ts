import type { CinemaApi, Collection, MediaItem, MediaPatch } from '../types'

const lorem =
  'Una historia de ejemplo para probar el diseño. Sustituye esta sinopsis por los metadatos reales de tu biblioteca cuando conectes Jellyfin.'

const mk = (
  id: string,
  title: string,
  year: number,
  rating: number,
  genres: string[],
  hue: number,
  type: MediaItem['type'] = 'movie',
  featured = false,
): MediaItem => ({
  id,
  type,
  title,
  year,
  rating,
  genres,
  hue,
  featured,
  overview: lorem,
  runtimeMin: type === 'movie' ? 90 + ((id.charCodeAt(1) * 7) % 70) : undefined,
  seasons:
    type === 'show'
      ? [1, 2].map((n) => ({
          number: n,
          episodes: Array.from({ length: 6 }, (_, i) => ({
            id: `${id}-s${n}e${i + 1}`,
            number: i + 1,
            title: `Episodio ${i + 1}`,
            runtimeMin: 45,
          })),
        }))
      : undefined,
})

const baseItems: MediaItem[] = [
  mk('m1', 'La Odisea Demo', 2026, 8.0, ['Aventura', 'Acción', 'Fantasía'], 25, 'movie', true),
  mk('m2', 'Colisión', 2026, 6.3, ['Drama', 'Suspenso'], 200),
  mk('m3', 'Minus Uno', 2023, 7.6, ['Ciencia ficción', 'Acción'], 160, 'movie', true),
  mk('m4', 'Huracán', 2026, 7.5, ['Documental'], 210),
  mk('m5', 'Amor Posible', 2026, 7.6, ['Romance', 'Drama'], 340),
  mk('m6', 'Noche Fatal', 2025, 5.8, ['Acción', 'Crimen'], 0),
  mk('m7', 'Un Año de Vida', 2026, 7.5, ['Comedia', 'Ciencia ficción'], 300),
  mk('m8', 'Anillos de Poder', 2024, 7.2, ['Fantasía', 'Aventura'], 40, 'movie', true),
  mk('m9', 'El Arquero', 2025, 7.9, ['Aventura', 'Acción'], 90, 'movie', true),
  mk('m10', 'Sombras', 2025, 6.1, ['Terror', 'Suspenso'], 270),
  mk('s1', 'Crónicas del Norte', 2024, 8.4, ['Drama', 'Fantasía'], 220, 'show', true),
  mk('s2', 'Estación Cero', 2025, 7.8, ['Ciencia ficción', 'Misterio'], 180, 'show'),
  mk('s3', 'Cocina Caótica', 2023, 7.1, ['Comedia'], 55, 'show'),
]

const OKEY = 'homecine:overrides'
const readOverrides = (): Record<string, MediaPatch> => {
  try {
    return JSON.parse(localStorage.getItem(OKEY) ?? '{}')
  } catch {
    return {}
  }
}

const currentItems = (): MediaItem[] => {
  const ov = readOverrides()
  return baseItems.map((it) => (ov[it.id] ? { ...it, ...ov[it.id] } : it))
}

// Video de muestra libre (Blender Foundation) solo para probar el reproductor
const SAMPLE = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 150))

const baseCollections: Collection[] = [
  { id: 'all', name: 'Todo', icon: '✦', hue: 220 },
  {
    id: 'aventura',
    name: 'Aventura',
    icon: '🧭',
    hue: 30,
    itemIds: baseItems.filter((i) => i.genres.some((g) => ['Aventura', 'Acción'].includes(g))).map((i) => i.id),
  },
  {
    id: 'scifi',
    name: 'Ciencia ficción',
    icon: '🚀',
    hue: 190,
    itemIds: baseItems.filter((i) => i.genres.includes('Ciencia ficción')).map((i) => i.id),
  },
  {
    id: 'familia',
    name: 'Familia',
    icon: '🏠',
    hue: 140,
    itemIds: baseItems.filter((i) => i.genres.some((g) => ['Comedia', 'Romance'].includes(g))).map((i) => i.id),
  },
  {
    id: 'clasicos',
    name: 'Clásicos',
    icon: '🎞️',
    hue: 50,
    itemIds: baseItems.filter((i) => i.year <= 2024).map((i) => i.id),
  },
  {
    id: 'series',
    name: 'Series',
    icon: '📺',
    hue: 280,
    itemIds: baseItems.filter((i) => i.type === 'show').map((i) => i.id),
  },
]

const CKEY = 'homecine:collections'
const currentCollections = (): Collection[] => {
  try {
    const raw = localStorage.getItem(CKEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Collection[]
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch {
    /* ignore */
  }
  return baseCollections
}

const inCol = (c: string): MediaItem[] => {
  const all = currentItems()
  if (c === 'all') return all
  const col = currentCollections().find((x) => x.id === c)
  if (!col) return all
  const set = new Set(col.itemIds ?? [])
  return all.filter((i) => set.has(i.id))
}

export const mockApi: CinemaApi = {
  getCollections: () => delay(currentCollections()),
  inCollection: (c) => delay(inCol(c)),
  getFeatured: () => {
    const all = currentItems()
    const f = all.filter((i) => i.featured)
    return delay(f.length ? f : all.slice(0, 5))
  },
  getShelves: () => {
    const all = currentItems()
    return delay([
      { title: 'Agregadas recientemente', items: [...all].reverse().slice(0, 10) },
      { title: 'Tendencias', items: all.slice(0, 10) },
      { title: 'Series', items: all.filter((i) => i.type === 'show') },
      {
        title: 'Acción y aventura',
        items: all.filter((i) => i.genres.some((g) => ['Acción', 'Aventura'].includes(g))),
      },
    ])
  },
  list: (type) => delay(currentItems().filter((i) => i.type === type)),
  listAll: () => delay(currentItems()),
  get: (id) => delay(currentItems().find((i) => i.id === id)),
  search: (q) =>
    delay(currentItems().filter((i) => i.title.toLowerCase().includes(q.trim().toLowerCase()))),
  update: (id, patch) => {
    const ov = readOverrides()
    ov[id] = { ...ov[id], ...patch }
    localStorage.setItem(OKEY, JSON.stringify(ov))
    const updated = currentItems().find((i) => i.id === id)
    if (!updated) return Promise.reject(new Error('No encontrado'))
    return delay(updated)
  },
  saveCollection: (col) => {
    const list = [...currentCollections()]
    const idx = list.findIndex((c) => c.id === col.id)
    if (idx >= 0) list[idx] = col
    else list.push(col)
    localStorage.setItem(CKEY, JSON.stringify(list))
    return delay(col)
  },
  deleteCollection: (id) => {
    if (id === 'all') return delay(undefined)
    const list = currentCollections().filter((c) => c.id !== id)
    localStorage.setItem(CKEY, JSON.stringify(list))
    return delay(undefined)
  },
  resetOverrides: () => {
    localStorage.removeItem(OKEY)
    localStorage.removeItem(CKEY)
    return delay(undefined)
  },
  streamUrl: () => SAMPLE,
}
