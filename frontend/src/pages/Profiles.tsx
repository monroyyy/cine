import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAdminPin, PROFILES, useProfile } from '../hooks'

export default function Profiles() {
  const { profile, setProfile } = useProfile()
  const nav = useNavigate()
  const [askPin, setAskPin] = useState(false)
  const [pin, setPin] = useState('')
  const [err, setErr] = useState(false)

  const choose = (id: 'viewer' | 'admin') => {
    if (id === 'admin' && !profile.isAdmin && getAdminPin()) {
      setAskPin(true)
      setPin('')
      setErr(false)
      return
    }
    setProfile(id)
    nav(id === 'admin' ? '/admin' : '/')
  }

  const verify = (e: React.FormEvent) => {
    e.preventDefault()
    if (pin === getAdminPin()) {
      setProfile('admin')
      nav('/admin')
    } else {
      setErr(true)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 pb-16 pt-32 sm:pt-24">
      <h1 className="text-center text-3xl font-black sm:text-4xl">¿Quién está viendo?</h1>
      <p className="mt-2 text-center text-sm text-white/50">
        El perfil de administrador permite editar títulos, descripciones, pósters y destacados.
      </p>

      <div className="mt-10 grid w-full max-w-xl grid-cols-1 gap-5 sm:grid-cols-2">
        {PROFILES.map((p) => {
          const active = p.id === profile.id
          return (
            <button
              key={p.id}
              onClick={() => choose(p.id)}
              className={`group flex flex-col items-center rounded-2xl border p-8 text-center backdrop-blur transition-all hover:-translate-y-1 ${
                active
                  ? 'border-white/50 bg-white/15 shadow-[0_0_30px_rgba(255,255,255,0.12)]'
                  : 'border-white/10 bg-white/5 hover:border-white/30 hover:bg-white/10'
              }`}
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/10 text-4xl transition-transform group-hover:scale-110">
                {p.icon}
              </span>
              <span className="mt-4 text-xl font-bold">{p.name}</span>
              <span className="mt-1 text-xs text-white/50">
                {p.isAdmin ? 'Editar catálogo, imágenes y destacados' : 'Solo ver películas y series'}
              </span>
              {active && (
                <span className="mt-3 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-medium text-white">
                  Activo
                </span>
              )}
            </button>
          )
        })}
      </div>

      {askPin && (
        <form
          onSubmit={verify}
          className="mt-8 w-full max-w-xs rounded-2xl border border-white/15 bg-white/10 p-5 text-center backdrop-blur"
        >
          <div className="text-sm font-semibold">PIN de Administrador</div>
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            autoFocus
            value={pin}
            onChange={(e) => {
              setPin(e.target.value)
              setErr(false)
            }}
            placeholder="••••"
            className="mt-3 w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2 text-center text-lg tracking-[0.4em] outline-none focus:border-white/40"
          />
          {err && <div className="mt-2 text-xs text-rose-400">PIN incorrecto</div>}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setAskPin(false)}
              className="flex-1 rounded-full border border-white/15 py-2 text-xs hover:bg-white/10"
            >
              Cancelar
            </button>
            <button type="submit" className="flex-1 rounded-full bg-white py-2 text-xs font-semibold text-black">
              Entrar
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
