import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProfile } from '../hooks'
import { AVATARS, AVATAR_CATEGORIES, GLOW_COLORS, getAvatarDataUri } from '../data/avatars'
import type { Profile } from '../types'

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(String(reader.result))
        const min = Math.min(img.width, img.height)
        const sx = (img.width - min) / 2
        const sy = (img.height - min) / 2
        ctx.drawImage(img, sx, sy, min, min, 0, 0, size, size)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.onerror = reject
      img.src = String(reader.result)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export default function Profiles({ onPicked }: { onPicked?: () => void }) {
  const { profile, profiles, setProfile, upsertProfile, deleteProfile } = useProfile()
  const nav = useNavigate()

  const [manage, setManage] = useState(false)
  const [pinTarget, setPinTarget] = useState<Profile | null>(null)
  const [pinPurpose, setPinPurpose] = useState<'enter' | 'edit'>('enter')
  const [pinVal, setPinVal] = useState('')
  const [pinErr, setPinErr] = useState(false)

  // Editor de perfil + Galería de avatares estilo Netflix
  const [editing, setEditing] = useState<Profile | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [pickingAvatar, setPickingAvatar] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const finishPick = (p: Profile) => {
    setProfile(p.id)
    onPicked?.()
    nav('/')
  }

  const openEditor = (p: Profile) => {
    setEditing({ ...p })
    setIsNew(false)
    setPickingAvatar(false)
  }

  const completePinAction = (target: Profile, purpose: 'enter' | 'edit') => {
    setPinTarget(null)
    if (purpose === 'edit') openEditor(target)
    else finishPick(target)
  }

  const choose = (p: Profile) => {
    if (manage) {
      if (p.pin) {
        setPinTarget(p)
        setPinPurpose('edit')
        setPinVal('')
        setPinErr(false)
        return
      }
      openEditor(p)
      return
    }
    if (p.pin) {
      setPinTarget(p)
      setPinPurpose('enter')
      setPinVal('')
      setPinErr(false)
      return
    }
    finishPick(p)
  }

  const startCreate = () => {
    const unused = AVATARS.find((a) => !profiles.some((p) => p.avatarId === a.id)) ?? AVATARS[0]
    setEditing({
      id: `user_${Date.now()}`,
      name: '',
      isAdmin: false,
      isKids: false,
      avatarId: unused.id,
      glowColor: unused.glow,
      pin: '',
    })
    setIsNew(true)
    setPickingAvatar(false)
  }

  const onPinChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 4)
    setPinVal(clean)
    setPinErr(false)
    if (clean.length === 4 && pinTarget) {
      if (clean === pinTarget.pin) {
        completePinAction(pinTarget, pinPurpose)
      } else {
        setPinErr(true)
        setTimeout(() => setPinVal(''), 420)
      }
    }
  }

  // Captura teclado numérico (0-9, Backspace, Escape) automáticamente al abrir el modal de PIN
  useEffect(() => {
    if (!pinTarget) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinTarget(null)
        return
      }
      if (e.key === 'Backspace') {
        e.preventDefault()
        setPinVal((prev) => prev.slice(0, -1))
        setPinErr(false)
        return
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        setPinVal((prev) => {
          if (prev.length >= 4) return prev
          const next = prev + e.key
          setPinErr(false)
          if (next.length === 4) {
            if (next === pinTarget.pin) {
              const target = pinTarget
              const purpose = pinPurpose
              setTimeout(() => completePinAction(target, purpose), 80)
            } else {
              setPinErr(true)
              setTimeout(() => setPinVal(''), 420)
            }
          }
          return next
        })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinTarget, pinPurpose])

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    const name = editing.name.trim()
    if (!name) return
    const cleanPin = (editing.pin ?? '').replace(/\D/g, '').slice(0, 4)
    upsertProfile({
      ...editing,
      name,
      pin: cleanPin.length === 4 ? cleanPin : undefined,
    })
    setEditing(null)
    setPickingAvatar(false)
  }

  // ── VISTA 1: GALERÍA DE AVATARES ESTILO NETFLIX ("Elige un icono para el perfil") ──
  if (editing && pickingAvatar) {
    return (
      <div className="min-h-screen px-4 pb-16 pt-10 sm:px-10">
        <div className="mx-auto max-w-5xl">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setPickingAvatar(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white/85 transition hover:border-white/40 hover:bg-white/15 hover:text-white"
                aria-label="Volver"
              >
                ←
              </button>
              <div>
                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Editar perfil</h1>
                <p className="text-xs text-white/55 sm:text-sm">Elige un icono para el perfil.</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-white/75">{editing.name || 'Nuevo perfil'}</span>
              <img
                src={getAvatarDataUri(editing.avatarId, editing.customAvatar)}
                alt="Vista previa"
                className="h-12 w-12 rounded-full border-2 border-white/40 object-cover shadow-lg"
                style={{ boxShadow: `0 0 22px ${editing.glowColor}66` }}
              />
            </div>
          </div>

          {/* Subir foto propia */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4">
            <div>
              <div className="text-sm font-bold text-white">Foto personalizada</div>
              <div className="text-xs text-white/50">Sube cualquier imagen desde tu computadora (JPG, PNG, WebP).</div>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-full border border-white/20 bg-white/10 px-5 py-2 text-xs font-semibold text-white transition hover:bg-white hover:text-black"
            >
              Subir imagen…
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                const dataUrl = await resizeImageToDataUrl(f)
                setEditing({ ...editing, customAvatar: dataUrl })
                setPickingAvatar(false)
              }}
            />
          </div>

          {/* Categorías de avatares ilustrados */}
          <div className="space-y-9">
            {AVATAR_CATEGORIES.map((cat) => (
              <section key={cat}>
                <h2 className="mb-4 text-lg font-extrabold tracking-tight text-white">{cat}</h2>
                <div className="grid grid-cols-3 gap-4 sm:grid-cols-5 md:grid-cols-6">
                  {AVATARS.filter((a) => a.category === cat).map((a) => {
                    const selected = !editing.customAvatar && editing.avatarId === a.id
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setEditing({
                            ...editing,
                            avatarId: a.id,
                            customAvatar: undefined,
                            glowColor: a.glow,
                          })
                          setPickingAvatar(false)
                        }}
                        className="group flex flex-col items-center gap-2 text-center"
                      >
                        <div
                          className={`relative aspect-square w-full max-w-[116px] overflow-hidden rounded-full border-2 transition-all duration-250 group-hover:scale-105 ${
                            selected ? 'scale-105 border-white' : 'border-white/15 group-hover:border-white/75'
                          }`}
                          style={{
                            boxShadow: selected ? `0 0 28px ${a.glow}88` : undefined,
                          }}
                        >
                          <img src={getAvatarDataUri(a.id)} alt={a.name} className="h-full w-full object-cover" />
                        </div>
                        <span className="text-xs font-medium text-white/65 transition group-hover:text-white">
                          {a.name}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // ── VISTA 2: EDITOR / CREADOR DE PERFIL ──
  if (editing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
        <form
          onSubmit={saveEdit}
          className="animate-fade-up w-full max-w-lg rounded-3xl border border-white/12 bg-[#0d0d15]/95 p-6 shadow-[0_28px_80px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:p-8"
        >
          <h1 className="text-2xl font-black tracking-tight">
            {isNew ? 'Crear nuevo perfil' : `Editar perfil: ${editing.name}`}
          </h1>
          <p className="mt-1 text-xs text-white/50">
            Personaliza el avatar, color de aura, PIN de acceso y control parental.
          </p>

          {/* Avatar circular interactivo */}
          <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:gap-6">
            <button
              type="button"
              onClick={() => setPickingAvatar(true)}
              className="group relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-2 border-white/30 transition hover:scale-105 hover:border-white"
              style={{ boxShadow: `0 0 32px ${editing.glowColor}66` }}
            >
              <img
                src={getAvatarDataUri(editing.avatarId, editing.customAvatar)}
                alt="Avatar"
                className="h-full w-full object-cover"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-xs font-bold text-white opacity-0 transition group-hover:opacity-100">
                Cambiar
              </span>
            </button>

            <div className="w-full flex-1">
              <label className="block text-xs font-semibold text-white/65">
                Nombre del perfil
                <input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="Ej. Jorge, Mamá, Niños…"
                  maxLength={20}
                  required
                  autoFocus
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-medium text-white outline-none focus:border-white/45"
                />
              </label>
              <button
                type="button"
                onClick={() => setPickingAvatar(true)}
                className="mt-2.5 text-xs font-semibold text-sky-400 transition hover:text-sky-300"
              >
                Elegir icono o subir foto →
              </button>
            </div>
          </div>

          {/* Color de aura circular */}
          <div className="mt-6">
            <div className="mb-2 text-xs font-semibold text-white/65">Color del halo luminoso</div>
            <div className="flex flex-wrap gap-2.5">
              {GLOW_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setEditing({ ...editing, glowColor: c })}
                  className={`h-7 w-7 rounded-full transition-transform hover:scale-110 ${
                    editing.glowColor === c ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0d0d15]' : ''
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>

          {/* PIN de 4 dígitos */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-white/65">
              PIN de 4 dígitos (opcional)
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                value={editing.pin ?? ''}
                onChange={(e) => setEditing({ ...editing, pin: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                placeholder="Ej. 1234"
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-bold tracking-[0.35em] text-white outline-none focus:border-white/45"
              />
              {editing.pin && editing.pin.length > 0 && editing.pin.length < 4 && (
                <span className="mt-1 block text-[11px] font-medium text-amber-300">
                  Faltan {4 - editing.pin.length} dígitos para activar el PIN.
                </span>
              )}
            </label>

            {!editing.isAdmin && (
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 sm:mt-5">
                <div>
                  <div className="text-xs font-bold text-white">Perfil Infantil</div>
                  <div className="text-[11px] text-white/50">Solo G / PG</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(editing.isKids)}
                  onChange={(e) => setEditing({ ...editing, isKids: e.target.checked })}
                  className="h-4 w-4 accent-emerald-400"
                />
              </label>
            )}
          </div>

          {/* Botones */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            {!isNew && !editing.isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  deleteProfile(editing.id)
                  setEditing(null)
                }}
                className="rounded-full border border-rose-500/35 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/15"
              >
                Eliminar perfil
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-full border border-white/15 px-5 py-2.5 text-xs font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-full bg-white px-6 py-2.5 text-xs font-bold text-black transition hover:bg-white/90"
              >
                Guardar
              </button>
            </div>
          </div>
        </form>
      </div>
    )
  }

  // ── VISTA PRINCIPAL: PERFIL 2 · ESTILO DISNEY+ / APPLE TV+ (AVATARES CIRCULARES CON AURA) ──
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-16">
      <div className="absolute left-6 top-6 text-sm font-black tracking-[0.28em] text-white/90 sm:left-10 sm:top-8">
        HOMECINE
      </div>

      <h1 className="animate-fade-up text-center text-3xl font-black tracking-tight sm:text-5xl">
        {manage ? 'Administrar perfiles' : '¿Quién está viendo?'}
      </h1>
      <p className="mt-2.5 text-center text-sm text-white/50">
        {manage
          ? 'Selecciona un perfil para cambiar su imagen, color, PIN o control infantil.'
          : 'Cada perfil tiene su propia lista, historial y recomendaciones.'}
      </p>

      {/* Fila de avatares circulares con halo luminoso */}
      <div className="mt-12 flex flex-wrap items-start justify-center gap-8 sm:gap-11">
        {profiles.map((p, idx) => {
          const isCurrent = p.id === profile.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => choose(p)}
              style={{ animationDelay: `${idx * 60}ms` }}
              className="group animate-fade-up flex w-28 flex-col items-center text-center transition-transform duration-300 hover:scale-105 active:scale-95 sm:w-36"
            >
              <div
                className="relative h-28 w-28 overflow-hidden rounded-full border-[3px] border-white/20 transition-all duration-300 group-hover:border-white sm:h-36 sm:w-36"
                style={{
                  boxShadow: isCurrent ? `0 0 36px ${p.glowColor}66` : `0 12px 30px rgba(0,0,0,0.6)`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = `0 0 44px ${p.glowColor}99`
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = isCurrent
                    ? `0 0 36px ${p.glowColor}66`
                    : `0 12px 30px rgba(0,0,0,0.6)`
                }}
              >
                <img
                  src={getAvatarDataUri(p.avatarId, p.customAvatar)}
                  alt={p.name}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                {p.isKids && !manage && (
                  <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-black tracking-widest text-emerald-300 backdrop-blur-md">
                    KIDS
                  </span>
                )}
                {manage && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-xl text-white backdrop-blur-[2px] transition group-hover:bg-black/45">
                    ✎
                  </span>
                )}
              </div>

              <span className="mt-4 flex items-center gap-1.5 text-base font-bold text-white/80 transition-colors group-hover:text-white">
                <span className="truncate">{p.name}</span>
                {p.pin && <span className="text-xs text-white/50" title="Protegido con PIN">🔒</span>}
              </span>
              {p.isAdmin && <span className="mt-0.5 text-[11px] font-medium text-white/40">Administrador</span>}
              {p.isKids && <span className="mt-0.5 text-[11px] font-medium text-emerald-400/80">Solo G / PG</span>}
            </button>
          )
        })}

        {/* Botón circular + Nuevo perfil */}
        <button
          type="button"
          onClick={startCreate}
          className="group animate-fade-up flex w-28 flex-col items-center text-center transition-transform duration-300 hover:scale-105 active:scale-95 sm:w-36"
        >
          <div className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-dashed border-white/25 bg-white/[0.04] text-4xl font-light text-white/60 transition-all duration-300 group-hover:border-white/75 group-hover:bg-white/10 group-hover:text-white sm:h-36 sm:w-36">
            ＋
          </div>
          <span className="mt-4 text-base font-semibold text-white/60 transition-colors group-hover:text-white">
            Nuevo perfil
          </span>
        </button>
      </div>

      {/* Botón Administrar perfiles */}
      <div className="mt-12 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setManage((m) => !m)}
          className={`rounded-full border px-7 py-2.5 text-xs font-bold uppercase tracking-[0.14em] transition-all duration-200 ${
            manage
              ? 'border-white bg-white text-black shadow-[0_6px_24px_rgba(255,255,255,0.2)]'
              : 'border-white/20 bg-white/[0.05] text-white/75 hover:border-white/50 hover:bg-white/10 hover:text-white'
          }`}
        >
          {manage ? 'Listo' : 'Administrar perfiles'}
        </button>
      </div>

      {/* Modal PIN de 4 dígitos */}
      {pinTarget && (
        <div
          className="animate-fade fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md"
          onClick={() => setPinTarget(null)}
        >
          <div
            className="animate-fade-up w-full max-w-sm rounded-3xl border border-white/15 bg-[#0e0e16]/95 p-7 text-center shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={getAvatarDataUri(pinTarget.avatarId, pinTarget.customAvatar)}
              alt={pinTarget.name}
              className="mx-auto h-16 w-16 rounded-full border-2 border-white/30 object-cover"
              style={{ boxShadow: `0 0 28px ${pinTarget.glowColor}77` }}
            />
            <h2 className="mt-4 text-lg font-extrabold">PIN de {pinTarget.name}</h2>
            <p className="mt-1 text-xs text-white/50">
              {pinPurpose === 'edit'
                ? 'Ingresa los 4 dígitos para editar este perfil.'
                : 'Ingresa los 4 dígitos para acceder a este perfil.'}
            </p>

            {/* 4 casillas visuales */}
            <div className="mx-auto mt-6 flex w-56 justify-between gap-2.5">
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < pinVal.length
                const isNext = idx === pinVal.length && !pinErr
                return (
                  <div
                    key={idx}
                    className={`flex h-14 w-12 items-center justify-center rounded-xl border text-2xl font-black transition-all ${
                      pinErr
                        ? 'border-rose-500 bg-rose-500/15 text-rose-300'
                        : filled
                          ? 'border-sky-400 bg-white/10 text-white shadow-[0_0_16px_rgba(56,189,248,0.3)]'
                          : isNext
                            ? 'border-white/55 bg-white/[0.06] text-white/30'
                            : 'border-white/20 bg-black/50 text-white/30'
                    }`}
                  >
                    {filled ? '•' : ''}
                  </div>
                )
              })}
            </div>

            {pinErr && <div className="mt-3 text-xs font-semibold text-rose-400">PIN incorrecto, intenta de nuevo.</div>}

            {/* Teclado numérico táctil / clic (además de teclado físico 0-9) */}
            <div className="mx-auto mt-6 grid w-56 grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onPinChange(pinVal + d)}
                  className="flex h-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-base font-bold text-white transition hover:border-white/30 hover:bg-white/15 active:scale-95"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPinTarget(null)}
                className="flex h-12 items-center justify-center rounded-xl text-xs font-semibold text-white/55 transition hover:bg-white/10 hover:text-white"
              >
                Salir
              </button>
              <button
                type="button"
                onClick={() => onPinChange(pinVal + '0')}
                className="flex h-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-base font-bold text-white transition hover:border-white/30 hover:bg-white/15 active:scale-95"
              >
                0
              </button>
              <button
                type="button"
                aria-label="Borrar dígito"
                onClick={() => {
                  setPinVal((p) => p.slice(0, -1))
                  setPinErr(false)
                }}
                className="flex h-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-sm font-bold text-white/75 transition hover:bg-white/15 hover:text-white active:scale-95"
              >
                ⌫
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
