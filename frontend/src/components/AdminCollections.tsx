import { useState } from 'react'
import { api } from '../api'
import type { Collection, MediaItem } from '../types'

const EMOJIS = ['✨', '🚀', '🧭', '🎬', '🔥', '👻', '🏠', '🎞️', '📺', '❤️', '⚔️', '🎭']

export function AdminCollections({
  collections,
  items,
  onChanged,
}: {
  collections: Collection[]
  items: MediaItem[]
  onChanged: () => void
}) {
  const [editing, setEditing] = useState<Collection | null>(null)
  const [saving, setSaving] = useState(false)

  const editable = collections.filter((c) => c.id !== 'all')

  const startNew = () =>
    setEditing({
      id: `col-${Date.now().toString(36)}`,
      name: 'Nueva colección',
      icon: '✨',
      hue: 210,
      itemIds: [],
    })

  const toggleItem = (id: string) => {
    if (!editing) return
    const cur = editing.itemIds ?? []
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
    setEditing({ ...editing, itemIds: next })
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing || !api.saveCollection) return
    setSaving(true)
    await api.saveCollection({ ...editing, name: editing.name.trim() || 'Colección', icon: editing.icon.trim() || '✨' })
    setSaving(false)
    setEditing(null)
    onChanged()
  }

  const remove = async (id: string) => {
    if (!api.deleteCollection) return
    await api.deleteCollection(id)
    if (editing?.id === id) setEditing(null)
    onChanged()
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/50">
          Personaliza los chips de la pantalla de inicio y qué títulos aparecen dentro de cada uno.
        </p>
        <button
          onClick={startNew}
          className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-white/90"
        >
          + Nueva colección
        </button>
      </div>

      {editing && (
        <form
          onSubmit={save}
          className="space-y-4 rounded-2xl border border-white/20 bg-white/[0.05] p-5 backdrop-blur"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold">Vista previa del chip:</span>
            <div
              style={{ ['--h' as string]: editing.hue }}
              className="flex items-center gap-2 rounded-2xl border border-[hsl(var(--h)_80%_65%)] bg-[hsl(var(--h)_60%_50%/0.18)] px-5 py-2.5 text-sm font-medium text-white shadow-[0_0_22px_hsl(var(--h)_80%_55%/0.45)]"
            >
              <span className="text-lg">{editing.icon || '✨'}</span>
              <span>{editing.name || 'Colección'}</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs text-white/60">
              Nombre
              <input
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                required
                className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none focus:border-white/35"
              />
            </label>
            <label className="block text-xs text-white/60">
              Icono / Emoji
              <input
                value={editing.icon}
                onChange={(e) => setEditing({ ...editing, icon: e.target.value })}
                maxLength={4}
                className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none focus:border-white/35"
              />
            </label>
            <label className="block text-xs text-white/60">
              Color ({editing.hue}°)
              <input
                type="range"
                min={0}
                max={360}
                value={editing.hue}
                onChange={(e) => setEditing({ ...editing, hue: Number(e.target.value) })}
                className="mt-3 w-full accent-white"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEditing({ ...editing, icon: em })}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-base hover:bg-white/15"
              >
                {em}
              </button>
            ))}
          </div>

          <div>
            <div className="mb-2 text-xs text-white/60">
              Títulos incluidos ({editing.itemIds?.length ?? 0} seleccionados)
            </div>
            <div className="grid max-h-56 gap-2 overflow-y-auto rounded-xl border border-white/10 bg-black/30 p-3 sm:grid-cols-2">
              {items.map((it) => {
                const checked = editing.itemIds?.includes(it.id) ?? false
                return (
                  <label
                    key={it.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-white/5"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(it.id)}
                      className="accent-white"
                    />
                    <span className="truncate font-medium">{it.title}</span>
                    <span className="ml-auto text-white/40">{it.year}</span>
                  </label>
                )
              })}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-white/90"
            >
              {saving ? 'Guardando…' : 'Guardar colección'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-full border border-white/15 px-4 py-2 text-xs hover:bg-white/10"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur">
        {editable.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-4 p-4">
            <span
              style={{ borderColor: `hsl(${c.hue} 80% 60%)` }}
              className="flex h-10 w-10 items-center justify-center rounded-xl border bg-white/5 text-lg"
            >
              {c.icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{c.name}</div>
              <div className="text-xs text-white/50">{c.itemIds?.length ?? 0} títulos</div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setEditing({ ...c, itemIds: [...(c.itemIds ?? [])] })}
                className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-white/90"
              >
                ✎ Editar
              </button>
              <button
                onClick={() => remove(c.id)}
                className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20"
              >
                Eliminar
              </button>
            </div>
          </div>
        ))}
        {!editable.length && (
          <p className="p-6 text-center text-sm text-white/50">No hay colecciones personalizadas.</p>
        )}
      </div>
    </div>
  )
}
