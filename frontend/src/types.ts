export type MediaType = 'movie' | 'show'

export interface PlatformDef {
  id: string
  name: string
  icon: string
  hue: number
  /** Ruta al logo SVG oficial en /platforms/ */
  logo: string
}

export const PLATFORMS: PlatformDef[] = [
  { id: 'disney', name: 'Disney+', icon: '✦', hue: 205, logo: '/platforms/disney.svg' },
  { id: 'hbomax', name: 'HBO Max', icon: '◈', hue: 275, logo: '/platforms/hbomax.svg' },
  { id: 'netflix', name: 'Netflix', icon: 'N', hue: 356, logo: '/platforms/netflix.svg' },
  { id: 'prime', name: 'Prime Video', icon: '▸', hue: 195, logo: '/platforms/prime.svg' },
  { id: 'paramount', name: 'Paramount+', icon: '★', hue: 210, logo: '/platforms/paramount.svg' },
  { id: 'appletv', name: 'Apple TV+', icon: '', hue: 220, logo: '/platforms/appletv.svg' },
  { id: 'vix', name: 'ViX', icon: 'V', hue: 22, logo: '/platforms/vix.svg' },
]

export function getPlatformDef(name?: string): PlatformDef | undefined {
  if (!name) return undefined
  return PLATFORMS.find((p) => p.name.toLowerCase() === name.toLowerCase() || p.id === name.toLowerCase())
}

export interface MediaItem {
  id: string
  type: MediaType
  title: string
  year: number
  rating: number
  runtimeMin?: number
  genres: string[]
  overview: string
  /** Plataforma de streaming de origen (Disney+, HBO Max, Netflix, Prime Video, etc.) */
  platform?: string
  /** URL de póster; si falta se dibuja un degradado con el título */
  posterUrl?: string
  backdropUrl?: string
  /** Matiz (0-360) usado por el póster generado */
  hue: number
  /** Si aparece en el carrusel principal (Hero) */
  featured?: boolean
  seasons?: Season[]
}

export type MediaPatch = Partial<
  Pick<
    MediaItem,
    | 'title'
    | 'year'
    | 'rating'
    | 'runtimeMin'
    | 'genres'
    | 'overview'
    | 'platform'
    | 'posterUrl'
    | 'backdropUrl'
    | 'hue'
    | 'featured'
  >
>

export interface Profile {
  id: 'viewer' | 'admin'
  name: string
  isAdmin: boolean
  icon: string
}

export interface Season {
  number: number
  episodes: Episode[]
}

export interface Episode {
  id: string
  number: number
  title: string
  runtimeMin: number
}

export interface Collection {
  id: string
  name: string
  icon: string
  hue: number
  /** Logo SVG opcional para plataformas */
  logo?: string
  /** IDs de títulos incluidos (si se omite en 'all', incluye todo) */
  itemIds?: string[]
}

export interface Shelf {
  title: string
  items: MediaItem[]
}

export interface WatchInfo {
  label: string
  sub: string
  nextId?: string
}

/**
 * Contrato que debe cumplir cualquier backend (mock, Jellyfin, catálogo estático).
 * El resto de la app solo conoce esta interfaz.
 */
export interface CinemaApi {
  getFeatured(): Promise<MediaItem[]>
  getShelves(): Promise<Shelf[]>
  /** Colecciones definidas por el usuario (etiquetas/colecciones de Jellyfin) */
  getCollections(): Promise<Collection[]>
  inCollection(collectionId: string): Promise<MediaItem[]>
  list(type: MediaType): Promise<MediaItem[]>
  listAll(): Promise<MediaItem[]>
  get(id: string): Promise<MediaItem | undefined>
  getWatchInfo?(id: string): Promise<WatchInfo | undefined>
  search(q: string): Promise<MediaItem[]>
  update(id: string, patch: MediaPatch): Promise<MediaItem>
  saveCollection?(col: Collection): Promise<Collection>
  deleteCollection?(id: string): Promise<void>
  resetOverrides?(): Promise<void>
  refreshLibrary?(): Promise<void>
  streamUrl(itemId: string): string
}
