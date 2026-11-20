import { useEffect, useState, useCallback } from 'react'
import type { Profile } from './types'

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

const KEY = 'homecine:watchlist'
const read = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

export function useWatchlist() {
  const [ids, setIds] = useState<string[]>(read)
  useEffect(() => {
    const sync = () => setIds(read())
    window.addEventListener('watchlist', sync)
    return () => window.removeEventListener('watchlist', sync)
  }, [])
  const toggle = useCallback((id: string) => {
    const cur = read()
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
    localStorage.setItem(KEY, JSON.stringify(next))
    window.dispatchEvent(new Event('watchlist'))
  }, [])
  return { ids, has: (id: string) => ids.includes(id), toggle }
}

export const PROFILES: Profile[] = [
  { id: 'viewer', name: 'Casa', isAdmin: false, icon: '🍿' },
  { id: 'admin', name: 'Admin', isAdmin: true, icon: '⚙️' },
]

const PKEY = 'homecine:profile'
const readProfile = (): Profile => {
  const id = localStorage.getItem(PKEY)
  return PROFILES.find((p) => p.id === id) ?? PROFILES[0]
}

export function useProfile() {
  const [profile, setState] = useState<Profile>(readProfile)
  useEffect(() => {
    const sync = () => setState(readProfile())
    window.addEventListener('profile', sync)
    return () => window.removeEventListener('profile', sync)
  }, [])
  const setProfile = useCallback((id: Profile['id']) => {
    localStorage.setItem(PKEY, id)
    window.dispatchEvent(new Event('profile'))
  }, [])
  return { profile, setProfile }
}

const PINKEY = 'homecine:admin_pin'
export function getAdminPin(): string {
  return localStorage.getItem(PINKEY) ?? ''
}
export function setAdminPin(pin: string) {
  const clean = pin.trim()
  if (clean) localStorage.setItem(PINKEY, clean)
  else localStorage.removeItem(PINKEY)
}
