import { useEffect, useState, useCallback } from 'react'
import type { MediaItem, Profile } from './types'

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>()
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    setLoading(true)
    fn().then((d) => {
      if (alive) {
        setData(d)
        setLoading(false)
      }
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { data, loading }
}

const DEFAULT_PROFILES: Profile[] = [
  { id: 'admin', name: 'Admin', isAdmin: true, avatarId: 'hero', glowColor: '#f43f5e' },
  { id: 'casa', name: 'Casa', isAdmin: false, avatarId: 'penguin', glowColor: '#38bdf8' },
  { id: 'kids', name: 'Niños', isAdmin: false, isKids: true, avatarId: 'bear', glowColor: '#34d399' },
]

const PROFILES_KEY = 'homecine:profiles_v2'
const ACTIVE_KEY = 'homecine:profile'
const PINKEY = 'homecine:admin_pin'

export function readProfiles(): Profile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Profile[]
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // fallback
  }
  // Migra PIN antiguo de admin si existía
  const legacyPin = localStorage.getItem(PINKEY) ?? ''
  const initial = DEFAULT_PROFILES.map((p) => (p.id === 'admin' && legacyPin ? { ...p, pin: legacyPin } : p))
  localStorage.setItem(PROFILES_KEY, JSON.stringify(initial))
  return initial
}

export function saveProfiles(list: Profile[]) {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(list))
  window.dispatchEvent(new Event('profile'))
}

export function getActiveProfile(): Profile {
  const list = readProfiles()
  const id = localStorage.getItem(ACTIVE_KEY)
  return list.find((p) => p.id === id) ?? list[0]
}

export function useProfile() {
  const [profiles, setProfiles] = useState<Profile[]>(readProfiles)
  const [profile, setState] = useState<Profile>(getActiveProfile)

  useEffect(() => {
    const sync = () => {
      setProfiles(readProfiles())
      setState(getActiveProfile())
    }
    window.addEventListener('profile', sync)
    return () => window.removeEventListener('profile', sync)
  }, [])

  const setProfile = useCallback((id: string) => {
    localStorage.setItem(ACTIVE_KEY, id)
    sessionStorage.setItem('homecine:profile_picked', '1')
    window.dispatchEvent(new Event('profile'))
    window.dispatchEvent(new Event('watchlist'))
  }, [])

  const upsertProfile = useCallback((p: Profile) => {
    const list = readProfiles()
    const idx = list.findIndex((x) => x.id === p.id)
    const next = idx >= 0 ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p]
    saveProfiles(next)
  }, [])

  const deleteProfile = useCallback((id: string) => {
    const list = readProfiles()
    const target = list.find((x) => x.id === id)
    if (!target || target.isAdmin || list.length <= 1) return
    const next = list.filter((x) => x.id !== id)
    saveProfiles(next)
    if (localStorage.getItem(ACTIVE_KEY) === id) {
      localStorage.setItem(ACTIVE_KEY, next[0].id)
      window.dispatchEvent(new Event('profile'))
    }
  }, [])

  return { profile, profiles, setProfile, upsertProfile, deleteProfile }
}

/** Compatibilidad con Admin Security tab (sincroniza con el PIN del perfil Admin) */
export function getAdminPin(): string {
  const admin = readProfiles().find((p) => p.isAdmin)
  return admin?.pin ?? localStorage.getItem(PINKEY) ?? ''
}

export function setAdminPin(pin: string) {
  const clean = pin.trim()
  if (clean) localStorage.setItem(PINKEY, clean)
  else localStorage.removeItem(PINKEY)
  const list = readProfiles().map((p) => (p.isAdmin ? { ...p, pin: clean || undefined } : p))
  saveProfiles(list)
}

/** Filtro de Modo Infantil: solo permite G, PG, TV-G, TV-PG sin terror */
export function isAllowedForProfile(item: MediaItem, profile: Profile): boolean {
  if (!profile.isKids) return true
  const isHorror = item.genres.some((g) => /terror|horror/i.test(g))
  if (isHorror) return false
  return item.ageRating === 'G' || item.ageRating === 'PG' || item.ageRating === 'TV-G' || item.ageRating === 'TV-PG'
}

/** Mi lista independiente por perfil (conserva datos previos en el primer perfil) */
function wlKey(profileId: string): string {
  return `homecine:watchlist:${profileId}`
}

const readWatchlist = (profileId: string): string[] => {
  try {
    const raw = localStorage.getItem(wlKey(profileId))
    if (raw !== null) return JSON.parse(raw)
    // Migra lista heredada al perfil admin/casa
    if (profileId === 'admin' || profileId === 'casa') {
      const legacy = localStorage.getItem('homecine:watchlist')
      if (legacy) return JSON.parse(legacy)
    }
    return []
  } catch {
    return []
  }
}

export function useWatchlist() {
  const [pid, setPid] = useState(() => getActiveProfile().id)
  const [ids, setIds] = useState<string[]>(() => readWatchlist(getActiveProfile().id))

  useEffect(() => {
    const sync = () => {
      const curId = getActiveProfile().id
      setPid(curId)
      setIds(readWatchlist(curId))
    }
    window.addEventListener('watchlist', sync)
    window.addEventListener('profile', sync)
    return () => {
      window.removeEventListener('watchlist', sync)
      window.removeEventListener('profile', sync)
    }
  }, [])

  const toggle = useCallback(
    (id: string) => {
      const curId = getActiveProfile().id
      const cur = readWatchlist(curId)
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
      localStorage.setItem(wlKey(curId), JSON.stringify(next))
      window.dispatchEvent(new Event('watchlist'))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pid],
  )
  return { ids, has: (id: string) => ids.includes(id), toggle }
}
