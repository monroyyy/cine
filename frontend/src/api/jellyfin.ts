import {
  PLATFORMS,
  type CinemaApi,
  type Collection,
  type Episode,
  type MediaItem,
  type MediaPatch,
  type MediaSegment,
  type MediaType,
  type Season,
  type SubtitleTrack,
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

interface JfMediaStream {
  Type?: string
  Index?: number
  Codec?: string
  Language?: string
  DisplayLanguage?: string
  Title?: string
  DisplayTitle?: string
  IsDefault?: boolean
  IsForced?: boolean
  IsHearingImpaired?: boolean
  IsExternal?: boolean
}

interface JfItem {
  Id: string
  Name: string
  Type: string
  SeriesId?: string
  SeriesName?: string
  ProductionYear?: number
  CommunityRating?: number
  OfficialRating?: string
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
  MediaSources?: { Id?: string; MediaStreams?: JfMediaStream[] }[]
}

const LANG_NAMES: Record<string, string> = {
  spa: 'Español',
  es: 'Español',
  eng: 'Inglés',
  en: 'Inglés',
  fre: 'Francés',
  fra: 'Francés',
  fr: 'Francés',
  por: 'Portugués',
  pt: 'Portugués',
  ita: 'Italiano',
  it: 'Italiano',
  ger: 'Alemán',
  deu: 'Alemán',
  de: 'Alemán',
  jpn: 'Japonés',
  ja: 'Japonés',
  kor: 'Coreano',
  ko: 'Coreano',
}

const TEXT_SUB_CODECS = new Set(['subrip', 'srt', 'ass', 'ssa', 'vtt', 'webvtt', 'mov_text', 'text', 'ttml', 'smi'])

function extractSubtitles(d: JfItem): SubtitleTrack[] {
  const source = d.MediaSources?.[0]
  const streams = source?.MediaStreams ?? []
  if (!streams.length) return []
  const sourceId = source?.Id ?? d.Id
  const token = getJellyfinSession()?.token ?? ''
  const base = mediaBase()
  const raw = streams.filter(
    (s) =>
      s.Type === 'Subtitle' &&
      typeof s.Index === 'number' &&
      (!s.Codec || TEXT_SUB_CODECS.has(s.Codec.toLowerCase())),
  )
  const counts = new Map<string, number>()
  return raw.map((s) => {
    const code = (s.Language ?? 'und').toLowerCase()
    const baseLang = LANG_NAMES[code] ?? s.DisplayLanguage ?? (code === 'und' ? 'Subtítulos' : code.toUpperCase())
    const titleLower = `${s.Title ?? ''} ${s.DisplayTitle ?? ''}`.toLowerCase()
    const isForced = Boolean(s.IsForced || /forced|forzad/.test(titleLower))
    const isSdh = Boolean(s.IsHearingImpaired || /\bsdh\b|cc/.test(titleLower))
    const isLat = /lat|mex|419/.test(titleLower)
    let label = baseLang
    if (isLat && baseLang === 'Español') label = 'Español (Latino)'
    if (isForced) label += ' (Forzados)'
    else if (isSdh) label += ' (SDH)'
    else if (s.IsExternal) label += ' (Externo)'

    const n = (counts.get(label) ?? 0) + 1
    counts.set(label, n)
    if (n > 1) label = `${label} ${n}`

    return {
      index: s.Index!,
      label,
      lang: code,
      url: `${base}/Videos/${d.Id}/${sourceId}/Subtitles/${s.Index}/0/Stream.vtt?api_key=${encodeURIComponent(token)}`,
      isDefault: s.IsDefault,
      isForced,
    }
  })
}

function normalizeAgeRating(raw: string | undefined, isShow: boolean): string | undefined {
  if (!raw) return undefined
  const s = raw.trim().toUpperCase().replace(/^[A-Z]{2}-/, '')
  if (/^(G|ATP|ALL|AA|A|0\+?|U|L|TP|TV-G|TV-Y)$/.test(s)) return isShow ? 'TV-G' : 'G'
  if (/^(PG|TV-PG|TV-Y7|TV-Y7-FV|6\+?|7\+?|8\+?|9\+?|10\+?)$/.test(s)) return isShow ? 'TV-PG' : 'PG'
  if (/^(PG-13|PG13|TV-14|B|12\+?|13\+?|14\+?)$/.test(s)) return isShow ? 'TV-14' : 'PG-13'
  if (/^(R|NC-17|TV-MA|B-15|B15|C|D|15\+?|16\+?|17\+?|18\+?|X|MA|M)$/.test(s)) return isShow ? 'TV-MA' : 'R'
  return undefined
}

function inferAgeRating(d: JfItem): string {
  const isShow = d.Type === 'Series' || d.Type === 'Episode'
  const title = (d.SeriesName ?? d.Name).toLowerCase()

  // Overrides precisos MPAA/TV para títulos conocidos cuyo metadata regional en TMDB suele variar
  if (/spider-verso|spider-verse|un nuevo universo/.test(title)) return 'PG'
  if (/tierra de osos|brother bear|phineas|herbie|snoopy|peanuts/.test(title)) return 'G'
  if (/gravity falls/.test(title)) return 'TV-PG'
  if (/la granja|barnyard|grinch|mini esp|momias|alvin/.test(title)) return 'PG'
  if (/batman|norbit|contra lo imposible|ford v|harry potter|brand new day|un nuevo d[ií]a|odisea|odyssey/.test(title)) {
    return 'PG-13'
  }
  if (/visionquest/.test(title)) return 'TV-14'
  if (/chucky|resident evil/.test(title)) return 'R'
  if (/baki|derry/.test(title)) return 'TV-MA'

  const fromJf = normalizeAgeRating(d.OfficialRating, isShow)
  if (fromJf) return fromJf

  const genres = (d.Genres ?? []).map((g) => g.toLowerCase())
  const hasG = (keys: string[]) => genres.some((g) => keys.some((k) => g.includes(k)))

  if (hasG(['terror', 'horror'])) return isShow ? 'TV-MA' : 'R'
  if (hasG(['crimen', 'crime', 'guerra', 'war'])) return isShow ? 'TV-MA' : 'R'
  if (hasG(['familia', 'family']) && !hasG(['acción', 'action', 'suspenso', 'thriller'])) return isShow ? 'TV-G' : 'G'
  if (hasG(['animación', 'animation']) && !hasG(['acción', 'action'])) return isShow ? 'TV-PG' : 'PG'
  return isShow ? 'TV-14' : 'PG-13'
}

function inferContentAdvisory(d: JfItem, ageRating: string): string {
  const title = (d.SeriesName ?? d.Name).toLowerCase()
  const genres = (d.Genres ?? []).map((g) => g.toLowerCase())
  const hasG = (keys: string[]) => genres.some((g) => keys.some((k) => g.includes(k)))

  if (/baki/.test(title)) return 'Combates intensos, violencia gráfica, sangre, lenguaje adulto'
  if (/derry/.test(title)) return 'Terror intenso, violencia perturbadora, sangre, lenguaje fuerte'
  if (/chucky/.test(title)) return 'Terror, violencia gráfica, sangre, humor negro, lenguaje fuerte'
  if (/resident evil/.test(title)) return 'Terror de supervivencia, violencia intensa, sangre, suspenso'
  if (/batman/.test(title)) return 'Violencia de acción intensa, temática oscura, suspenso, lenguaje'
  if (/spider-man|visionquest/.test(title)) return 'Secuencias de acción, violencia de ciencia ficción, aventura'
  if (/contra lo imposible|ford v/.test(title)) return 'Acción de carreras, drama intenso, lenguaje moderado'
  if (/harry potter/.test(title)) return 'Violencia fantástica, momentos de tensión, aventura'
  if (/norbit/.test(title)) return 'Humor crudo, comedia irreverente, lenguaje sugerente'
  if (/odisea|odyssey/.test(title)) return 'Batallas épicas, acción intensa, aventura dramática'

  if (ageRating === 'R' || ageRating === 'TV-MA') {
    if (hasG(['terror', 'horror'])) return 'Terror intenso, sangre, violencia gráfica, lenguaje fuerte'
    return 'Violencia intensa, temática adulta, lenguaje fuerte'
  }
  if (ageRating === 'PG-13' || ageRating === 'TV-14') {
    const parts: string[] = []
    if (hasG(['acción', 'action'])) parts.push('Secuencias de acción intensa')
    if (hasG(['suspenso', 'thriller', 'misterio', 'mystery'])) parts.push('suspenso')
    if (hasG(['ciencia ficci', 'sci-fi', 'fantas'])) parts.push('violencia fantástica')
    if (hasG(['drama'])) parts.push('temática dramática')
    if (hasG(['comedia', 'comedy'])) parts.push('humor irreverente')
    if (!parts.length) return 'Acción moderada, suspenso, lenguaje leve'
    const joined = parts.slice(0, 3).join(', ')
    return joined.charAt(0).toUpperCase() + joined.slice(1)
  }
  if (ageRating === 'PG' || ageRating === 'TV-PG') {
    if (hasG(['animación', 'animation'])) return 'Aventura animada, humor travieso, acción suave'
    return 'Humor ligero, aventura familiar, acción suave'
  }
  return 'Aventura familiar, humor ligero, apto para todo público'
}

function ageTier(ageRating?: string): number {
  switch (ageRating) {
    case 'G':
    case 'TV-G':
      return 0
    case 'PG':
    case 'TV-PG':
      return 1
    case 'PG-13':
    case 'TV-14':
      return 2
    case 'R':
    case 'TV-MA':
    case 'NC-17':
      return 4
    default:
      return 2
  }
}

function isMatureRating(ageRating?: string): boolean {
  return ageRating === 'R' || ageRating === 'TV-MA' || ageRating === 'NC-17'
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
    /visionquest|brand new day|un nuevo d[ií]a|un nuevo universo|into the spider-verse|contra lo imposible|ford v|gravity falls|marvel|disney|pixar|lucasfilm|20th century|searchlight/.test(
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
  if (/apple|snoopy|peanuts|charlie brown/.test(hay)) {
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
  const ageRating = inferAgeRating(d)
  return {
    id: d.Id,
    type: d.Type === 'Series' || isEp ? 'show' : 'movie',
    title: isEp && d.SeriesName ? `${d.SeriesName} · T${d.ParentIndexNumber ?? 1}:E${d.IndexNumber ?? 1}` : d.Name,
    year: d.ProductionYear ?? new Date().getFullYear(),
    rating: d.CommunityRating ?? 0,
    ageRating,
    contentAdvisory: inferContentAdvisory(d, ageRating),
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
    const [latest, all] = await Promise.all([
      jfFetch<JfItem[]>(`/Users/${uid}/Items/Latest?Limit=12&IncludeItemTypes=Movie,Series&Fields=${FIELDS}`),
      this.listAll(),
    ])

    const hasGenre = (it: MediaItem, keys: string[]) =>
      it.genres.some((g) => keys.some((k) => g.toLowerCase().includes(k)))
    const isHorror = (it: MediaItem) => hasGenre(it, ['terror', 'horror'])
    const byRating = (list: MediaItem[]) => [...list].sort((a, b) => b.rating - a.rating)

    const candidates = [
      { title: 'Mejor valoradas', items: byRating(all).slice(0, 10) },
      { title: 'Agregadas recientemente', items: latest.map((i) => mapItem(i)) },
      { title: 'Estrenos recientes', items: byRating(all.filter((i) => i.year >= 2025)) },
      {
        title: 'Para ver en familia',
        items: byRating(
          all.filter(
            (i) =>
              !isHorror(i) &&
              !isMatureRating(i.ageRating) &&
              (i.ageRating === 'G' ||
                i.ageRating === 'PG' ||
                i.ageRating === 'TV-G' ||
                i.ageRating === 'TV-PG' ||
                hasGenre(i, ['familia'])),
          ),
        ),
      },
      {
        title: 'Para ver hoy (menos de 2 horas)',
        items: byRating(all.filter((i) => i.type === 'movie' && i.runtimeMin && i.runtimeMin <= 115)),
      },
      {
        title: 'Maratón de fin de semana (+2 horas)',
        items: byRating(all.filter((i) => i.type === 'movie' && i.runtimeMin && i.runtimeMin >= 120)),
      },
      { title: 'Clásicos y nostalgia', items: byRating(all.filter((i) => i.year <= 2015)) },
      { title: 'Adrenalina y Acción', items: byRating(all.filter((i) => hasGenre(i, ['acci', 'aventura']))) },
      {
        title: 'Noche de Terror y Suspenso',
        items: byRating(all.filter((i) => hasGenre(i, ['terror', 'horror', 'suspens', 'misterio']))),
      },
      { title: 'Animación y Anime', items: byRating(all.filter((i) => hasGenre(i, ['animaci']))) },
      {
        title: 'Mundos de Fantasía y Ciencia Ficción',
        items: byRating(all.filter((i) => hasGenre(i, ['fantas', 'ciencia ficci', 'sci-fi']))),
      },
      { title: 'Series para maratonear', items: byRating(all.filter((i) => i.type === 'show')) },
    ]

    // Filtra filas con >= 2 títulos y evita duplicados exactos
    const seen = new Set<string>()
    return candidates.filter((sh) => {
      if (sh.items.length < 2) return false
      if (sh.title === 'Mejor valoradas' || sh.title === 'Agregadas recientemente') return true
      const sig = sh.items
        .map((i) => i.id)
        .sort()
        .join(',')
      if (seen.has(sig)) return false
      seen.add(sig)
      return true
    })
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
    const base = mediaBase()
    const bySeason = new Map<number, Episode[]>()
    for (const e of eps.Items) {
      const sNum = e.ParentIndexNumber ?? 1
      const list = bySeason.get(sNum) ?? []
      list.push({
        id: e.Id,
        number: e.IndexNumber ?? list.length + 1,
        title: e.Name,
        runtimeMin: e.RunTimeTicks ? Math.round(e.RunTimeTicks / 600_000_000) : 45,
        overview: e.Overview ?? '',
        thumbUrl: e.ImageTags?.Primary
          ? `${base}/Items/${e.Id}/Images/Primary?fillWidth=480&quality=82&format=webp`
          : undefined,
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
    const base = mediaBase()
    const item = await jfFetch<JfItem>(`/Users/${uid}/Items/${id}`).catch(() => undefined)
    if (!item) return undefined
    const subtitles = extractSubtitles(item)
    const curAgeRating = inferAgeRating(item)
    if (item.Type !== 'Episode' || !item.SeriesId) {
      let recommendedMovie: WatchInfo['recommendedMovie']
      if (item.Type === 'Movie') {
        const curGenres = new Set((item.Genres ?? []).map((g) => g.toLowerCase()))
        const isHorror = curGenres.has('terror') || curGenres.has('horror')
        const curTier = ageTier(curAgeRating)
        const curPlatform = inferPlatform(item)
        const curYear = item.ProductionYear ?? 2020
        const movies = await this.list('movie').catch(() => [] as MediaItem[])
        const best = movies
          .filter((m) => m.id !== id)
          .map((m) => {
            const mSet = new Set(m.genres.map((g) => g.toLowerCase()))
            const mHorror = mSet.has('terror') || mSet.has('horror')
            const mTier = ageTier(m.ageRating)

            // Guardias de clasificación y género: nunca recomendar terror ni 18+ después de una película familiar/no-terror
            if (mHorror && !isHorror) return { m, score: -99 }
            if (mTier >= 4 && curTier <= 2) return { m, score: -99 }

            let shared = 0
            for (const g of mSet) if (curGenres.has(g)) shared++
            const union = new Set([...curGenres, ...mSet]).size || 1
            // Similitud Jaccard (evita que películas con muchos géneros genéricos ganen siempre)
            let score = (shared / union) * 6

            // Afinidad fuerte de terror con terror y familiar con familiar
            if (isHorror && mHorror) score += 4.5
            if (curTier <= 1 && mTier <= 1) score += 2.4

            // Compatibilidad de clasificación por edad
            const tierDiff = Math.abs(curTier - mTier)
            if (tierDiff === 0) score += 1.8
            else if (tierDiff === 1) score += 0.6
            else score -= tierDiff * 1.2

            // Misma plataforma y cercanía de época
            if (m.platform && m.platform === curPlatform) score += 0.55
            if (Math.abs(m.year - curYear) <= 8) score += 0.45

            // Peso ligero por calificación (no domina los empates)
            score += m.rating * 0.12

            return { m, score }
          })
          .filter((x) => x.score > 0.5)
          .sort((a, b) => b.score - a.score)[0]?.m

        if (best) {
          recommendedMovie = {
            id: best.id,
            title: best.title,
            year: best.year,
            rating: best.rating,
            ageRating: best.ageRating,
            genres: best.genres,
            overview: best.overview,
            runtimeMin: best.runtimeMin,
            platform: best.platform,
            backdropUrl: best.backdropUrl,
            posterUrl: best.posterUrl,
          }
        }
      }
      return {
        label: item.Name,
        sub: `${item.ProductionYear ?? ''}`,
        ageRating: curAgeRating,
        contentAdvisory: inferContentAdvisory(item, curAgeRating),
        recommendedMovie,
        subtitles,
      }
    }
    const [eps, series] = await Promise.all([
      jfFetch<{ Items: JfItem[] }>(`/Shows/${item.SeriesId}/Episodes?UserId=${uid}&Fields=Overview`).catch(
        () => undefined,
      ),
      jfFetch<JfItem>(`/Users/${uid}/Items/${item.SeriesId}`).catch(() => undefined),
    ])
    const sorted = (eps?.Items ?? []).sort(
      (a, b) => (a.ParentIndexNumber ?? 1) - (b.ParentIndexNumber ?? 1) || (a.IndexNumber ?? 1) - (b.IndexNumber ?? 1),
    )
    const idx = sorted.findIndex((e) => e.Id === id)
    const next = idx >= 0 ? sorted[idx + 1] : undefined
    const showRating = series ? inferAgeRating(series) : curAgeRating
    return {
      label: item.SeriesName ?? item.Name,
      sub: `T${item.ParentIndexNumber ?? 1} · E${item.IndexNumber ?? 1} — ${item.Name}`,
      ageRating: showRating,
      contentAdvisory: inferContentAdvisory(series ?? item, showRating),
      subtitles,
      nextId: next?.Id,
      nextEpisode: next
        ? {
            id: next.Id,
            season: next.ParentIndexNumber ?? 1,
            number: next.IndexNumber ?? idx + 2,
            title: next.Name,
            overview: next.Overview ?? '',
            runtimeMin: next.RunTimeTicks ? Math.round(next.RunTimeTicks / 600_000_000) : undefined,
            thumbUrl: next.ImageTags?.Primary
              ? `${base}/Items/${next.Id}/Images/Primary?fillWidth=480&quality=82&format=webp`
              : undefined,
          }
        : undefined,
    }
  },

  async getMediaSegments(id: string): Promise<MediaSegment[]> {
    interface JfSegRes {
      Items?: { Type?: string; StartTicks?: number; EndTicks?: number }[]
    }
    const res = await jfFetch<JfSegRes>(`/MediaSegments/${id}`).catch(() => undefined)
    const fromJf = (res?.Items ?? [])
      .filter((s) => s.Type && typeof s.StartTicks === 'number' && typeof s.EndTicks === 'number')
      .map((s) => ({
        type: s.Type!,
        startSec: s.StartTicks! / 10_000_000,
        endSec: s.EndTicks! / 10_000_000,
      }))
    if (fromJf.length > 0) return fromJf

    // Fallback al índice local generado por detect-intros.py (/segments.json)
    try {
      const hit = cache.get('__local_segments__')
      let map: Record<string, MediaSegment[]>
      if (hit && hit.exp > Date.now()) {
        map = hit.data as Record<string, MediaSegment[]>
      } else {
        const r = await fetch('/segments.json')
        map = r.ok ? ((await r.json()) as Record<string, MediaSegment[]>) : {}
        cache.set('__local_segments__', { exp: Date.now() + 300_000, data: map })
      }
      return map[id.toLowerCase()] ?? []
    } catch {
      return []
    }
  },

  async search(q: string) {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
    const tokens = norm(q).split(/\s+/).filter(Boolean)
    if (!tokens.length) return []
    const all = await this.listAll()
    return all
      .filter((it) => {
        const hay = norm(
          [
            it.title,
            it.genres.join(' '),
            it.platform ?? '',
            it.ageRating ?? '',
            String(it.year),
            it.type === 'movie' ? 'pelicula peliculas movie' : 'serie series show',
          ].join(' '),
        )
        return tokens.every((t) => hay.includes(t))
      })
      .sort((a, b) => {
        // Prioriza coincidencias directas en el título
        const aTitle = norm(a.title).includes(tokens[0]) ? 1 : 0
        const bTitle = norm(b.title).includes(tokens[0]) ? 1 : 0
        return bTitle - aTitle || b.rating - a.rating
      })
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
      ...(patch.ageRating !== undefined && { OfficialRating: patch.ageRating }),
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
    const base = import.meta.env.DEV ? `http://${window.location.hostname}:8096` : '/jf'
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
    const isAppleSafari =
      /iPhone|iPad|iPod/i.test(ua) || (/Safari/i.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg|Firefox/i.test(ua))

    // En iPhone / iPad / Safari usa HLS MPEG-TS de 2s con stream-copy (0% transcodificación, arranque rápido en Wi-Fi)
    if (isAppleSafari) {
      const params = new URLSearchParams({
        MediaSourceId: itemId,
        DeviceId: deviceId(),
        PlaySessionId: `hc_${itemId.slice(0, 8)}`,
        VideoCodec: 'h264',
        AudioCodec: 'aac',
        VideoBitrate: '8000000',
        AudioBitrate: '192000',
        AllowVideoStreamCopy: 'true',
        AllowAudioStreamCopy: 'true',
        SegmentContainer: 'ts',
        SegmentLength: '2',
        MinSegments: '1',
        BreakOnNonKeyFrames: 'true',
        TranscodingMaxAudioChannels: '2',
        AudioStreamIndex: '1',
        ApiKey: token,
      })
      return `${base}/Videos/${itemId}/master.m3u8?${params.toString()}`
    }

    // Direct play puro (H.264/AAC) en Chrome/Edge/Firefox sin transcodificación
    return `${base}/Videos/${itemId}/stream?static=true&api_key=${encodeURIComponent(token)}`
  },
}
