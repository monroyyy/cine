import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IS_JELLYFIN } from '../api'
import { getJellyfinSession, loginJellyfin, logoutJellyfin } from '../api/jellyfin'

export default function Login() {
  const nav = useNavigate()
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const session = getJellyfinSession()

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    setLoading(true)
    try {
      await loginJellyfin(user.trim(), pass)
      nav('/', { replace: true })
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Usuario o contraseña incorrectos')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 pb-12 pt-24">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm space-y-4 rounded-3xl border border-white/15 bg-white/[0.05] p-7 backdrop-blur-md"
      >
        <div className="text-center">
          <div className="text-xs font-black tracking-[0.3em] text-white/60">HOMECINE</div>
          <h1 className="mt-2 text-2xl font-black">Iniciar sesión</h1>
          <p className="mt-1 text-xs text-white/50">
            {IS_JELLYFIN
              ? 'Usa tu usuario y contraseña de Jellyfin.'
              : 'Estás en modo de prueba (sin servidor Jellyfin conectado).'}
          </p>
        </div>

        {!IS_JELLYFIN ? (
          <div className="space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4 text-xs text-white/70">
            <p>
              Para conectar al servidor real, compila o inicia con{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-white">VITE_BACKEND=jellyfin</code>.
            </p>
            <Link
              to="/"
              className="block rounded-full bg-white py-2.5 text-center text-xs font-semibold text-black hover:bg-white/90"
            >
              Volver a la demo
            </Link>
          </div>
        ) : session ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-white/80">
              Conectado como <strong>{session.username}</strong>
            </p>
            <div className="flex gap-2">
              <Link
                to="/"
                className="flex-1 rounded-full bg-white py-2.5 text-xs font-semibold text-black"
              >
                Ir al inicio
              </Link>
              <button
                type="button"
                onClick={() => logoutJellyfin()}
                className="flex-1 rounded-full border border-white/15 py-2.5 text-xs hover:bg-white/10"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        ) : (
          <>
            <label className="block text-xs text-white/60">
              Usuario
              <input
                value={user}
                onChange={(e) => setUser(e.target.value)}
                required
                autoFocus
                autoComplete="username"
                className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm outline-none focus:border-white/35"
              />
            </label>
            <label className="block text-xs text-white/60">
              Contraseña
              <input
                type="password"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                autoComplete="current-password"
                className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm outline-none focus:border-white/35"
              />
            </label>
            {err && <div className="text-xs text-rose-400">{err}</div>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-white py-2.5 text-sm font-semibold text-black hover:bg-white/90 disabled:opacity-50"
            >
              {loading ? 'Conectando…' : 'Entrar'}
            </button>
          </>
        )}
      </form>
    </div>
  )
}
