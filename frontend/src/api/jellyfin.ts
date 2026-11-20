import {
  PLATFORMS,
  type CinemaApi,
  type Collection,
  type Episode,
  type MediaItem,
  type MediaPatch,
  type MediaType,
  type Season,
  type WatchInfo,
} from '../types'

const SKEY = 'homecine:jf_session'
const DKEY = 'homecine:jf_device'
const PKEY = 'homecine:jf_platforms'
const CACHE_TTL = 30_000
const FIELDS = 'Overview,Genres,Studios,Tags'

function readPlatformMap(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(PKEY) ?? '{}')
  } catch {
    return {}
  }
}

function writePlatform(id: string, platform?: string) {
  const cur = readPlatformMap()
  if (platform) cur[id] = platform
  else delete cur[id]
  localStorage.setItem(PKEY, JSON.stringify(cur))
}

const cache = new Map<string, { exp: number; data: unknown }>()
const inflight = new Map<string, Promise<unknown>>()

export function clearJellyfinCache() {
  cache.clear()
  inflight.clear()
}

function mediaBase(): string {
  return import.meta.env.DEV && typeof window !== 'undefined'
    ? `http://${window.location.hostname}:8096`
    : '/jf'
}

export interface JellyfinSession {
  token: string
  userId: string
  username: string
  isAdmin: boolean
}

function deviceId(): string {
  let id = localStorage.getItem(DKEY)
  if (!id) {
    id = crypto.randomUUID?.() ?? `hc-${Date.now()}-${Math.random().toString(36).slice(2)}`
    localStorage.setItem(DKEY, id)
  }
  return id
}

export function getJellyfinSession(): JellyfinSession | null {
  try {
    const raw = localStorage.getItem(SKEY)
    return raw ? (JSON.parse(raw) as JellyfinSession) : null
  } catch {
    return null
  }
}

export function logoutJellyfin() {
  clearJellyfinCache()
  localStorage.removeItem(SKEY)
  window.dispatchEvent(new Event('jf-session'))
}

function authHeader(token?: string): string {
  const base = `MediaBrowser Client="HomeCine", Device="Web", DeviceId="${deviceId()}", Version="1.0.0"`
  return token ? `${base}, Token="${token}"` : base
}

async function jfFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const isGet = method === 'GET'
  if (isGet) {
    const hit = cache.get(path)
    if (hit && hit.exp > Date.now()) return hit.data as T
    const pending = inflight.get(path)
    if (pending) return pending as Promise<T>
  }

  const run = (async () => {
    const s = getJellyfinSession()
    const headers = new Headers(init.headers)
    headers.set('Authorization', authHeader(s?.token))
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

    const res = await fetch(`${mediaBase()}${path}`, { ...init, headers })
    if (res.status === 401) {
      logoutJellyfin()
      throw new Error('Sesión expirada')
    }
    if (!res.ok) throw new Error(`Error Jellyfin (${res.status})`)
    if (res.status === 204) return undefined as T
    const data = (await res.json()) as T
    if (isGet) cache.set(path, { exp: Date.now() + CACHE_TTL, data })
    return data
  })()

  if (isGet) {
    inflight.set(path, run)
    run.finally(() => inflight.delete(path)).catch(() => {})
  }
  return run
}

export async function loginJellyfin(username: string, password: string): Promise<JellyfinSession> {
  interface AuthRes {
    AccessToken: string
    User: { Id: string; Name: string; Policy?: { IsAdministrator?: boolean } }
  }
  const data = await jfFetch<AuthRes>('/Users/AuthenticateByName', {
    method: 'POST',
    body: JSON.stringify({ Username: username, Pw: password }),
  })
  const session: JellyfinSession = {
    token: data.AccessToken,
    userId: data.User.Id,
    username: data.User.Name,
    isAdmin: Boolean(data.User.Policy?.IsAdministrator),
  }
  localStorage.setItem(SKEY, JSON.stringify(session))
  window.dispatchEvent(new Event('jf-session'))
  return session
}

interface JfItem {
  Id: string
  Name: string
  Type: string
  SeriesId?: string
  SeriesName?: string
  ProductionYear?: number
  CommunityRating?: number
  RunTimeTicks?: number
  Genres?: string[]
  Overview?: string
  Studios?: { Name: string }[]
  Tags?: string[]
  ImageTags?: { Primary?: string }
  BackdropImageTags?: string[]
  ParentBackdropItemId?: string
  ParentBackdropImageTags?: string[]
  ParentIndexNumber?: number
  IndexNumber?: number
}

function hashHue(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360
  return h
}

function inferPlatform(d: JfItem): string {
  const saved = readPlatformMap()[d.Id]
  if (saved) return saved
  const tag = d.Tags?.find((t) => t.toLowerCase().startsWith('platform:'))
  if (tag) return tag.slice('platform:'.length).trim()

  const hay = `${d.Name} ${(d.Studios ?? []).map((s) => s.Name).join(' ')}`.toLowerCase()
  if (
    /visionquest|brand new day|un nuevo d[ií]a|contra lo imposible|ford v|marvel|disney|pixar|lucasfilm|20th century|searchlight/.test(
      hay,
    )
  ) {
    return 'Disney+'
  }
  if (/derry|harry potter|hbo|warner|new line|\bdc\b|max/.test(hay)) {
    return 'HBO Max'
  }
  if (/odisea|odyssey|grinch|chucky|universal|amazon|mgm|focus|rogue|dreamworks/.test(hay)) {
    return 'Prime Video'
  }
  if (/paramount|nickelodeon|miramax/.test(hay)) {
    return 'Paramount+'
  }
  if (/apple/.test(hay)) {
    return 'Apple TV+'
  }
  return 'Netflix'
}

function mapItem(d: JfItem, seasons?: Season[]): MediaItem {
  const base = mediaBase()
  const isEp = d.Type === 'Episode'
  const posterId = isEp && d.SeriesId ? d.SeriesId : d.Id
  const hasPoster = Boolean(d.ImageTags?.Primary || (isEp && d.SeriesId))
  const backdropId = d.BackdropImageTags?.length ? d.Id : d.ParentBackdropItemId
  const hasBackdrop = Boolean(d.BackdropImageTags?.length || d.ParentBackdropImageTags?.length)
  return {
    id: d.Id,
    type: d.Type === 'Series' ? 'show' : 'movie',
    title: isEp && d.SeriesName ? `${d.SeriesName} · T${d.ParentIndexNumber ?? 1}:E${d.IndexNumber ?? 1}` : d.Name,
    year: d.ProductionYear ?? new Date().getFullYear(),
    rating: d.CommunityRating ?? 0,
    runtimeMin: d.RunTimeTicks ? Math.round(d.RunTimeTicks / 600_000_000) : undefined,
    genres: d.Genres ?? [],
    overview: d.Overview ?? '',
    platform: inferPlatform(d),
    posterUrl: hasPoster ? `${base}/Items/${posterId}/Images/Primary?fillWidth=360&quality=82&format=webp` : undefined,
    backdropUrl:
      hasBackdrop && backdropId
        ? `${base}/Items/${backdropId}/Images/Backdrop?maxWidth=1280&quality=80&format=webp`
        : undefined,
    hue: hashHue(d.Id),
    seasons,
  }
}

function requireUid(): string {
  const s = getJellyfinSession()
  if (!s) throw new Error('Sin sesión de Jellyfin')
  return s.userId
}

async function uploadJfImage(itemId: string, imageType: 'Primary' | 'Backdrop', dataUrl: string) {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl)
  if (!m) return
  const [, mime, b64] = m
  const s = getJellyfinSession()
  const res = await fetch(`/jf/Items/${itemId}/Images/${imageType}`, {
    method: 'POST',
    headers: {
      Authorization: authHeader(s?.token),
      'Content-Type': mime,
    },
    body: b64,
  })
  if (!res.ok) throw new Error(`Error al subir imagen ${imageType} (${res.status})`)
}

export const jellyfinApi: CinemaApi = {
  async getFeatured() {
    const uid = requireUid()
    // Comparte la misma consulta con getShelves() para deduplicar la llamada en Home
    const items = await jfFetch<JfItem[]>(
      `/Users/${uid}/Items/Latest?Limit=12&IncludeItemTypes=Movie,Series&Fields=${FIELDS}`,
    )
    return items.slice(0, 5).map((i) => mapItem(i))
  },

  async getShelves() {
    const uid = requireUid()
    const [latest, top, shows] = await Promise.all([
      jfFetch<JfItem[]>(`/Users/${uid}/Items/Latest?Limit=12&IncludeItemTypes=Movie,Series&Fields=${FIELDS}`),
      jfFetch<{ Items: JfItem[] }>(
        `/Users/${uid}/Items?SortBy=CommunityRating&SortOrder=Descending&Limit=12&Recursive=true&IncludeItemTypes=Movie,Series&Fields=${FIELDS}`,
      ),
      jfFetch<{ Items: JfItem[] }>(
        `/Users/${uid}/Items?SortBy=DateCreated&SortOrder=Descending&Limit=12&Recursive=true&IncludeItemTypes=Series&Fields=${FIELDS}`,
      ),
    ])
    return [
      { title: 'Agregadas recientemente', items: latest.map((i) => mapItem(i)) },
      { title: 'Mejor valoradas', items: top.Items.map((i) => mapItem(i)) },
      { title: 'Series', items: shows.Items.map((i) => mapItem(i)) },
    ].filter((s) => s.items.length > 0)
  },

  async getCollections(): Promise<Collection[]> {
    const uid = requireUid()
    const [all, boxsets] = await Promise.all([
      this.listAll(),
      jfFetch<{ Items: JfItem[] }>(`/Users/${uid}/Items?IncludeItemTypes=BoxSet&Recursive=true`).catch(() => ({
        Items: [] as JfItem[],
      })),
    ])
    const activePlatforms = new Set(all.map((i) => i.platform).filter(Boolean))
    const platformCols: Collection[] = PLATFORMS.filter(
      (p) => activePlatforms.has(p.name) || ['Disney+', 'HBO Max', 'Netflix', 'Prime Video'].includes(p.name),
    ).map((p) => ({
      id: `platform:${p.name}`,
      name: p.name,
      icon: p.icon,
      hue: p.hue,
      logo: p.logo,
      itemIds: all.filter((i) => i.platform === p.name).map((i) => i.id),
    }))
    return [
      { id: 'all', name: 'Todo', icon: '✦', hue: 220 },
      ...platformCols,
      ...boxsets.Items.map((b) => ({
        id: b.Id,
        name: b.Name,
        icon: '🎞️',
        hue: hashHue(b.Id),
      })),
    ]
  },

  async inCollection(collectionId: string) {
    if (collectionId === 'all') return this.listAll()
    if (collectionId.startsWith('platform:')) {
      const pName = collectionId.slice('platform:'.length)
      const all = await this.listAll()
      return all.filter((i) => i.platform === pName)
    }
    const uid = requireUid()
    const parent = `&ParentId=${encodeURIComponent(collectionId)}`
    const res = await jfFetch<{ Items: JfItem[] }>(
      `/Users/${uid}/Items?IncludeItemTypes=Movie,Series&Recursive=true&Limit=24&Fields=${FIELDS}${parent}`,
    )
    return res.Items.map((i) => mapItem(i))
  },

  async list(type: MediaType) {
    const uid = requireUid()
    const jfType = type === 'movie' ? 'Movie' : 'Series'
    const res = await jfFetch<{ Items: JfItem[] }>(
      `/Users/${uid}/Items?IncludeItemTypes=${jfType}&Recursive=true&SortBy=SortName&Fields=${FIELDS}`,
    )
    return res.Items.map((i) => mapItem(i))
  },

  async listAll() {
    const uid = requireUid()
    const res = await jfFetch<{ Items: JfItem[] }>(
      `/Users/${uid}/Items?IncludeItemTypes=Movie,Series&Recursive=true&SortBy=SortName&Fields=${FIELDS}`,
    )
    return res.Items.map((i) => mapItem(i))
  },

  async get(id: string) {
    const uid = requireUid()
    const item = await jfFetch<JfItem>(`/Users/${uid}/Items/${id}`)
    if (item.Type !== 'Series') return mapItem(item)

    const eps = await jfFetch<{ Items: JfItem[] }>(`/Shows/${id}/Episodes?UserId=${uid}&Fields=Overview`)
    const bySeason = new Map<number, Episode[]>()
    for (const e of eps.Items) {
      const sNum = e.ParentIndexNumber ?? 1
      const list = bySeason.get(sNum) ?? []
      list.push({
        id: e.Id,
        number: e.IndexNumber ?? list.length + 1,
        title: e.Name,
        runtimeMin: e.RunTimeTicks ? Math.round(e.RunTimeTicks / 600_000_000) : 45,
      })
      bySeason.set(sNum, list)
    }
    const seasons: Season[] = Array.from(bySeason.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([number, episodes]) => ({ number, episodes: episodes.sort((a, b) => a.number - b.number) }))
    return mapItem(item, seasons)
  },

  async getWatchInfo(id: string): Promise<WatchInfo | undefined> {
    const uid = requireUid()
    const item = await jfFetch<JfItem>(`/Users/${uid}/Items/${id}`).catch(() => undefined)
    if (!item) return undefined
    if (item.Type !== 'Episode' || !item.SeriesId) {
      return { label: item.Name, sub: `${item.ProductionYear ?? ''}` }
    }
    const eps = await jfFetch<{ Items: JfItem[] }>(`/Shows/${item.SeriesId}/Episodes?UserId=${uid}`).catch(
      () => undefined,
    )
    const sorted = (eps?.Items ?? []).sort(
      (a, b) => (a.ParentIndexNumber ?? 1) - (b.ParentIndexNumber ?? 1) || (a.IndexNumber ?? 1) - (b.IndexNumber ?? 1),
    )
    const idx = sorted.findIndex((e) => e.Id === id)
    const next = idx >= 0 ? sorted[idx + 1] : undefined
    return {
      label: item.SeriesName ?? item.Name,
      sub: `T${item.ParentIndexNumber ?? 1} · E${item.IndexNumber ?? 1} — ${item.Name}`,
      nextId: next?.Id,
    }
  },

  async search(q: string) {
    const uid = requireUid()
    const res = await jfFetch<{ Items: JfItem[] }>(
      `/Users/${uid}/Items?SearchTerm=${encodeURIComponent(q)}&IncludeItemTypes=Movie,Series&Recursive=true&Fields=${FIELDS}`,
    )
    return res.Items.map((i) => mapItem(i))
  },

  async update(id: string, patch: MediaPatch) {
    const uid = requireUid()
    if (patch.platform !== undefined) {
      writePlatform(id, patch.platform)
    }
    const cur = await jfFetch<Record<string, unknown>>(`/Users/${uid}/Items/${id}`)
    const existingTags = Array.isArray(cur.Tags) ? (cur.Tags as string[]) : []
    const nextTags =
      patch.platform !== undefined
        ? [
            ...existingTags.filter((t) => !t.toLowerCase().startsWith('platform:')),
            ...(patch.platform ? [`platform:${patch.platform}`] : []),
          ]
        : existingTags
    const next = {
      ...cur,
      ...(patch.title !== undefined && { Name: patch.title }),
      ...(patch.year !== undefined && { ProductionYear: patch.year }),
      ...(patch.rating !== undefined && { CommunityRating: patch.rating }),
      ...(patch.genres !== undefined && { Genres: patch.genres }),
      ...(patch.overview !== undefined && { Overview: patch.overview }),
      ...(patch.platform !== undefined && { Tags: nextTags }),
    }
    await jfFetch<void>(`/Items/${id}`, { method: 'POST', body: JSON.stringify(next) })
    if (patch.posterUrl?.startsWith('data:image/')) {
      await uploadJfImage(id, 'Primary', patch.posterUrl)
    }
    if (patch.backdropUrl?.startsWith('data:image/')) {
      await uploadJfImage(id, 'Backdrop', patch.backdropUrl)
    }
    clearJellyfinCache()
    const refreshed = await this.get(id)
    if (!refreshed) throw new Error('Error al recargar ítem')
    return refreshed
  },

  async refreshLibrary() {
    await jfFetch<void>('/Library/Refresh', { method: 'POST' })
    clearJellyfinCache()
  },

  streamUrl(itemId: string) {
    const token = getJellyfinSession()?.token ?? ''
    // En desarrollo evita el proxy de Vite para video (evita buffering/lag en archivos grandes);
    // en producción Caddy sirve /jf directamente sin overhead.
    const base = import.meta.env.DEV ? `http://${window.location.hostname}:8096` : '/jf'
    // Direct play puro (H.264/AAC) para hardware antiguo sin transcodificación
    return `${base}/Videos/${itemId}/stream?static=true&api_key=${encodeURIComponent(token)}`
  },
}
