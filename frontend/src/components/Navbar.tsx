import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useProfile } from '../hooks'
import { getAvatarDataUri } from '../data/avatars'
import type { MediaItem } from '../types'

const baseLinks = [
  ['/', 'Inicio'],
  ['/movies', 'Películas'],
  ['/shows', 'Series'],
  ['/watchlist', 'Mi lista'],
] as const

export function Navbar() {
  const [q, setQ] = useState('')
  const [openSearch, setOpenSearch] = useState(false)
  const [results, setResults] = useState<MediaItem[]>([])
  const [searching, setSearching] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const nav = useNavigate()
  const { pathname } = useLocation()
  const { profile } = useProfile()

  useEffect(() => {
    const on = () => setScrolled(scrollY > 40)
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  // Atajo "/" abre el buscador Spotlight y "Escape" lo cierra
  useEffect(() => {
    if (pathname.startsWith('/watch')) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'
      if (e.key === '/' && !typing) {
        e.preventDefault()
        setOpenSearch(true)
      } else if (e.key === 'Escape' && openSearch) {
        setOpenSearch(false)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [pathname, openSearch])

  useEffect(() => {
    if (openSearch) {
      setTimeout(() => inputRef.current?.focus(), 20)
    } else {
      setQ('')
      setResults([])
    }
  }, [openSearch])

  // Búsqueda instantánea en vivo mientras escribes
  useEffect(() => {
    const term = q.trim()
    if (!openSearch || !term) {
      setResults([])
      setSearching(false)
      return
    }
    let alive = true
    setSearching(true)
    const t = window.setTimeout(() => {
      api
        .search(term)
        .then((res) => {
          if (alive) {
            setResults(res.slice(0, 6))
            setSearching(false)
          }
        })
        .catch(() => {
          if (alive) setSearching(false)
        })
    }, 160)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q, openSearch])

  if (pathname.startsWith('/watch') || pathname === '/profiles') return null

  const links = profile.isAdmin ? [...baseLinks, ['/admin', 'Admin'] as const] : baseLinks

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-4 px-4 py-3.5 transition-all duration-300 sm:px-8 ${
          scrolled
            ? 'border-b border-white/[0.06] bg-[#07070b]/85 shadow-[0_8px_30px_rgba(0,0,0,0.6)] backdrop-blur-xl'
            : 'bg-gradient-to-b from-[#07070b]/90 via-[#07070b]/45 to-transparent'
        }`}
      >
        <NavLink to="/" className="shrink-0 text-sm font-black tracking-[0.28em] text-white">
          HOMECINE
        </NavLink>

        {/* Navegación minimalista estilo Disney+ con punto de acento */}
        <nav className="no-scrollbar flex items-center gap-5 overflow-x-auto sm:gap-7">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `group relative flex shrink-0 items-center gap-2 py-1 text-xs font-semibold tracking-wide transition-colors sm:text-sm ${
                  isActive ? 'text-white' : 'text-white/55 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`h-1.5 w-1.5 rounded-full transition-all duration-300 ${
                      isActive
                        ? 'scale-100 bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.9)]'
                        : 'scale-0 bg-white/40 group-hover:scale-75'
                    }`}
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Lupa circular + Avatar circular de perfil */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            aria-label="Buscar"
            title="Buscar ( / )"
            onClick={() => setOpenSearch(true)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/80 backdrop-blur-md transition hover:scale-105 hover:border-white/30 hover:bg-white/15 hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </button>

          <NavLink
            to="/profiles"
            title={`Perfil: ${profile.name} (Cambiar perfil)`}
            className="group relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-white/30 shadow-lg transition duration-200 hover:scale-105 hover:border-white"
            style={{ boxShadow: `0 0 18px ${profile.glowColor}55` }}
          >
            <img
              src={getAvatarDataUri(profile.avatarId, profile.customAvatar)}
              alt={profile.name}
              className="h-full w-full object-cover"
            />
          </NavLink>
        </div>
      </header>

      {/* Modal Buscador Spotlight instantáneo */}
      {openSearch && (
        <div
          className="animate-fade fixed inset-0 z-[70] flex items-start justify-center bg-black/75 px-4 pt-20 backdrop-blur-md sm:pt-28"
          onClick={() => setOpenSearch(false)}
        >
          <div
            className="animate-fade-up w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-[#0e0e16]/95 shadow-[0_24px_70px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (q.trim()) {
                  nav(`/search?q=${encodeURIComponent(q.trim())}`)
                  setOpenSearch(false)
                }
              }}
              className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 shrink-0 text-white/50">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                ref={inputRef}
                data-search
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar por título, género, plataforma o clasificación…"
                className="w-full bg-transparent text-sm text-white placeholder:text-white/40 outline-none"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => {
                    setQ('')
                    inputRef.current?.focus()
                  }}
                  className="rounded-md px-1.5 py-0.5 text-xs text-white/50 hover:text-white"
                  aria-label="Limpiar búsqueda"
                >
                  ✕
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenSearch(false)}
                className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/60 hover:bg-white/20 hover:text-white"
              >
                ESC
              </button>
            </form>

            <div className="max-h-96 overflow-y-auto p-3">
              {!q.trim() ? (
                <div className="px-2 py-3">
                  <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                    Búsquedas rápidas
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['Acción', 'Animación', 'Terror', 'Familia', 'Comedia', 'Disney+', 'Netflix', 'HBO Max', 'Prime Video', 'PG-13', 'R'].map(
                      (chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            setQ(chip)
                            inputRef.current?.focus()
                          }}
                          className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-medium text-white/75 transition hover:border-white/30 hover:bg-white/15 hover:text-white active:scale-95"
                        >
                          {chip}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              ) : searching ? (
                <p className="px-2 py-4 text-center text-xs text-white/50">Buscando…</p>
              ) : results.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-white/50">Sin resultados para “{q}”.</p>
              ) : (
                <>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {results.map((it, idx) => (
                      <Link
                        key={it.id}
                        to={`/details/${it.id}`}
                        onClick={() => setOpenSearch(false)}
                        style={{ animationDelay: `${idx * 40}ms` }}
                        className="group animate-fade-up flex items-center gap-3 rounded-xl border border-transparent bg-white/[0.04] p-2 transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:border-white/20 hover:bg-white/[0.11] hover:shadow-[0_10px_24px_rgba(0,0,0,0.45)] active:scale-[0.97]"
                      >
                        <div className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-white/10">
                          <div
                            className="h-full w-full transition-transform duration-300 group-hover:scale-110"
                            style={
                              it.posterUrl
                                ? { backgroundImage: `url(${it.posterUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                                : { backgroundImage: `linear-gradient(150deg, hsl(${it.hue} 55% 38%), #0b0b12)` }
                            }
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-white transition-colors group-hover:text-sky-300">
                            {it.title}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-white/55">
                            {it.year} · ★ {it.rating.toFixed(1)} {it.platform ? `· ${it.platform}` : ''}
                          </div>
                          {it.genres.length > 0 && (
                            <div className="mt-0.5 truncate text-[10px] text-white/40">
                              {it.genres.slice(0, 2).join(' · ')}
                            </div>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                  <div className="mt-3 border-t border-white/10 pt-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        nav(`/search?q=${encodeURIComponent(q.trim())}`)
                        setOpenSearch(false)
                      }}
                      className="text-xs font-semibold text-white/65 transition hover:text-white"
                    >
                      Ver todos los resultados para “{q.trim()}” →
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
