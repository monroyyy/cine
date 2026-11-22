import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { Constellation } from './components/Constellation'
import Home from './pages/Home'
import Details from './pages/Details'
import Watch from './pages/Watch'
import { Browse, Search, Watchlist } from './pages/Browse'
import Profiles from './pages/Profiles'
import Login from './pages/Login'
import { AdminEdit, AdminList } from './pages/Admin'
import { useKeyboardNav } from './useKeyboardNav'
import { IS_JELLYFIN } from './api'
import { getJellyfinSession } from './api/jellyfin'
import { useEffect, useState } from 'react'

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
      <div className="text-7xl font-black text-white/20">404</div>
      <p className="text-white/60">Esta página se perdió en el espacio.</p>
      <Link to="/" className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black">
        Volver al inicio
      </Link>
    </div>
  )
}

export default function App() {
  useKeyboardNav()
  const { pathname } = useLocation()
  const [hasSession, setHasSession] = useState(() => Boolean(getJellyfinSession()))
  const [pickedProfile, setPickedProfile] = useState(() => sessionStorage.getItem('homecine:profile_picked') === '1')

  useEffect(() => {
    const sync = () => setHasSession(Boolean(getJellyfinSession()))
    window.addEventListener('jf-session', sync)
    return () => window.removeEventListener('jf-session', sync)
  }, [])

  const isWatching = pathname.startsWith('/watch')
  const isProfilesPage = pathname === '/profiles'

  if (IS_JELLYFIN && !hasSession && pathname !== '/login') {
    return (
      <>
        <Constellation />
        <Navbar />
        <Login />
      </>
    )
  }

  // Pantalla "¿Quién está viendo?" al iniciar la app en una sesión nueva
  if (!pickedProfile && pathname !== '/login' && !isWatching) {
    return (
      <>
        <Constellation />
        <Profiles onPicked={() => setPickedProfile(true)} />
      </>
    )
  }

  return (
    <>
      {!isWatching && <Constellation />}
      {!isWatching && !isProfilesPage && <Navbar />}
      {/* solo opacidad: un transform rompería el reproductor (position: fixed) */}
      <div key={pathname} className="animate-fade">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/movies" element={<Browse type="movie" />} />
          <Route path="/shows" element={<Browse type="show" />} />
          <Route path="/details/:id" element={<Details />} />
          <Route path="/watch/:id" element={<Watch />} />
          <Route path="/watchlist" element={<Watchlist />} />
          <Route path="/search" element={<Search />} />
          <Route path="/profiles" element={<Profiles />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin" element={<AdminList />} />
          <Route path="/admin/edit/:id" element={<AdminEdit />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </>
  )
}
