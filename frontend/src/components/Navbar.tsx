import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useProfile } from '../hooks'

const baseLinks = [
  ['/', 'Inicio'],
  ['/movies', 'Películas'],
  ['/shows', 'Series'],
  ['/watchlist', 'Mi lista'],
] as const

export function Navbar() {
  const [q, setQ] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const nav = useNavigate()
  const { pathname } = useLocation()
  const { profile } = useProfile()

  useEffect(() => {
    const on = () => setScrolled(scrollY > 40)
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  // El reproductor ocupa toda la pantalla: sin navbar
  if (pathname.startsWith('/watch')) return null

  const links = profile.isAdmin ? [...baseLinks, ['/admin', 'Admin'] as const] : baseLinks

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 flex flex-wrap items-center gap-x-2 gap-y-2 px-3 py-3 transition-all duration-300 sm:flex-nowrap sm:gap-4 sm:px-8 ${
        scrolled ? 'bg-black/70 shadow-lg backdrop-blur-md' : 'bg-gradient-to-b from-black/80 to-transparent'
      }`}
    >
      <NavLink to="/" className="shrink-0 text-sm font-black tracking-[0.25em]">
        HOMECINE
      </NavLink>
      <nav className="no-scrollbar order-last mx-auto flex w-full justify-between gap-1 overflow-x-auto rounded-full border border-white/10 bg-white/5 p-1 backdrop-blur sm:order-none sm:w-auto sm:justify-start">
        {links.map(([to, label]) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `whitespace-nowrap rounded-full px-2.5 py-1 text-xs transition-colors sm:px-3 sm:text-sm ${
                isActive ? 'bg-white/15 text-white' : 'text-white/60 hover:text-white'
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <form
        className="ml-auto sm:ml-0"
        onSubmit={(e) => {
          e.preventDefault()
          if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`)
        }}
      >
        <input
          data-search
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()}
          placeholder="Buscar…"
          aria-label="Buscar"
          className="w-28 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm outline-none transition-all placeholder:text-white/40 focus:border-white/30 sm:w-44 sm:px-4 sm:focus:w-60"
        />
      </form>
      <NavLink
        to="/profiles"
        title="Cambiar perfil"
        className={({ isActive }) =>
          `flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors sm:px-3 sm:py-1.5 ${
            isActive || profile.isAdmin
              ? 'border-white/30 bg-white/15 text-white'
              : 'border-white/10 bg-white/5 text-white/80 hover:border-white/25 hover:text-white'
          }`
        }
      >
        <span>{profile.icon}</span>
        <span>{profile.name}</span>
      </NavLink>
    </header>
  )
}
