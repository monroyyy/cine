import { getPlatformDef, type Collection } from '../types'

export function CollectionChips({
  collections,
  active,
  onSelect,
}: {
  collections: Collection[]
  active: string
  onSelect: (id: string) => void
}) {
  return (
    <div className="no-scrollbar -mx-8 -my-9 flex items-center gap-4 overflow-x-auto px-8 py-10">
      {collections.map((c) => {
        const on = c.id === active
        const def = getPlatformDef(c.name)
        const logo = c.logo ?? def?.logo
        const hue = c.hue ?? def?.hue ?? 220

        return (
          <button
            key={c.id}
            onClick={() => onSelect(c.id)}
            title={c.name}
            style={{
              ['--h' as string]: hue,
              backgroundImage: on
                ? `radial-gradient(125% 110% at 50% 0%, hsl(${hue} 90% 58% / 0.42) 0%, hsl(${hue} 80% 25% / 0.18) 60%, rgba(12, 12, 20, 0.92) 100%)`
                : `radial-gradient(120% 100% at 50% 0%, hsl(${hue} 85% 55% / 0.18) 0%, hsl(${hue} 70% 18% / 0.06) 65%, rgba(12, 12, 18, 0.85) 100%)`,
              boxShadow: on
                ? `0 4px 18px -2px hsl(${hue} 90% 55% / 0.48), 0 0 12px -1px hsl(${hue} 85% 60% / 0.32), inset 0 1px 1px hsl(${hue} 95% 80% / 0.45)`
                : `0 2px 12px -4px hsl(${hue} 85% 50% / 0.2), inset 0 1px 0.5px rgba(255, 255, 255, 0.12)`,
              borderColor: on ? `hsl(${hue} 85% 65% / 0.85)` : `hsl(${hue} 70% 60% / 0.25)`,
            }}
            className={`group relative flex h-14 min-w-[144px] shrink-0 items-center justify-center rounded-2xl border px-6 text-sm font-semibold backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.03] ${
              on ? 'text-white' : 'text-white/80 hover:text-white'
            }`}
          >
            {/* Resplandor interior suave en la parte inferior */}
            <span
              aria-hidden
              style={{
                background: `radial-gradient(60% 50% at 50% 100%, hsl(${hue} 90% 60% / ${on ? 0.32 : 0.14}), transparent)`,
              }}
              className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300 group-hover:opacity-100"
            />

            {logo ? (
              <img
                src={logo}
                alt={c.name}
                className={`relative z-10 max-h-7 w-auto max-w-[110px] object-contain transition-all duration-300 ${
                  on
                    ? 'scale-105 brightness-110 drop-shadow-[0_2px_10px_rgba(255,255,255,0.28)]'
                    : 'opacity-85 group-hover:scale-105 group-hover:opacity-100'
                }`}
              />
            ) : (
              <span className="relative z-10 flex items-center gap-2">
                <span className="text-lg">{c.icon}</span>
                <span>{c.name}</span>
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
