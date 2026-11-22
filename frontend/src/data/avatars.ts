export interface AvatarDef {
  id: string
  name: string
  category: 'Los clásicos' | 'Cine y Héroes' | 'Animación y Kids'
  glow: string
  svg: string
}

const wrap = (bg: string, inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${bg}"/>${inner}</svg>`

export const AVATARS: AvatarDef[] = [
  // ── LOS CLÁSICOS ──
  {
    id: 'penguin',
    name: 'Pingüino',
    category: 'Los clásicos',
    glow: '#8b5cf6',
    svg: wrap(
      '#5b21b6',
      `<path d="M18 120 C18 54 34 38 60 38 C86 38 102 54 102 120 Z" fill="#1e1b4b"/>
       <path d="M28 120 C28 66 42 54 60 54 C78 54 92 66 92 120 Z" fill="#ffffff"/>
       <circle cx="44" cy="70" r="9" fill="#111827"/><circle cx="76" cy="70" r="9" fill="#111827"/>
       <circle cx="46" cy="67" r="3" fill="#fff"/><circle cx="78" cy="67" r="3" fill="#fff"/>
       <polygon points="60,76 50,86 70,86" fill="#f97316"/>`,
    ),
  },
  {
    id: 'panda',
    name: 'Panda',
    category: 'Los clásicos',
    glow: '#e2e8f0',
    svg: wrap(
      '#f1f5f9',
      `<circle cx="28" cy="30" r="18" fill="#18181b"/><circle cx="92" cy="30" r="18" fill="#18181b"/>
       <circle cx="60" cy="68" r="44" fill="#ffffff"/>
       <ellipse cx="42" cy="64" rx="14" ry="11" transform="rotate(-18 42 64)" fill="#18181b"/>
       <ellipse cx="78" cy="64" rx="14" ry="11" transform="rotate(18 78 64)" fill="#18181b"/>
       <circle cx="44" cy="62" r="4" fill="#fff"/><circle cx="76" cy="62" r="4" fill="#fff"/>
       <ellipse cx="60" cy="78" rx="7" ry="5" fill="#18181b"/>
       <path d="M52 87 Q60 93 68 87" stroke="#18181b" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
    ),
  },
  {
    id: 'chick',
    name: 'Pollo Gruñón',
    category: 'Los clásicos',
    glow: '#facc15',
    svg: wrap(
      '#fde047',
      `<path d="M40 0 Q50 22 60 12 Q70 24 80 0 Z" fill="#dc2626"/>
       <circle cx="38" cy="62" r="12" fill="#fff"/><circle cx="82" cy="62" r="12" fill="#fff"/>
       <circle cx="40" cy="64" r="5" fill="#111827"/><circle cx="80" cy="64" r="5" fill="#111827"/>
       <rect x="24" y="46" width="30" height="8" rx="4" transform="rotate(8 39 50)" fill="#ca8a04"/>
       <rect x="66" y="46" width="30" height="8" rx="4" transform="rotate(-8 81 50)" fill="#ca8a04"/>
       <polygon points="60,72 48,86 72,86" fill="#f97316"/>
       <ellipse cx="60" cy="94" rx="6" ry="8" fill="#dc2626"/>`,
    ),
  },
  {
    id: 'alien',
    name: 'Alien 3 Ojos',
    category: 'Los clásicos',
    glow: '#34d399',
    svg: wrap(
      '#10b981',
      `<circle cx="60" cy="52" r="17" fill="#fff"/><circle cx="28" cy="64" r="13" fill="#fff"/><circle cx="92" cy="64" r="13" fill="#fff"/>
       <circle cx="62" cy="54" r="7" fill="#064e3b"/><circle cx="30" cy="65" r="5.5" fill="#064e3b"/><circle cx="90" cy="65" r="5.5" fill="#064e3b"/>
       <circle cx="64" cy="51" r="2.5" fill="#fff"/><circle cx="31" cy="63" r="2" fill="#fff"/><circle cx="91" cy="63" r="2" fill="#fff"/>
       <path d="M40 88 Q60 104 82 84" stroke="#064e3b" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    ),
  },
  {
    id: 'fox',
    name: 'Zorro Astuto',
    category: 'Los clásicos',
    glow: '#fb923c',
    svg: wrap(
      '#ea580c',
      `<polygon points="10,10 46,34 16,58" fill="#9a3412"/><polygon points="110,10 74,34 104,58" fill="#9a3412"/>
       <path d="M12 72 Q60 125 108 72 L108 120 L12 120 Z" fill="#fff7ed"/>
       <circle cx="42" cy="64" r="6.5" fill="#18181b"/><circle cx="78" cy="64" r="6.5" fill="#18181b"/>
       <circle cx="44" cy="62" r="2" fill="#fff"/><circle cx="80" cy="62" r="2" fill="#fff"/>
       <polygon points="60,86 51,76 69,76" fill="#18181b"/>`,
    ),
  },
  {
    id: 'ninjacat',
    name: 'Gato Ninja',
    category: 'Los clásicos',
    glow: '#ef4444',
    svg: wrap(
      '#b91c1c',
      `<rect x="0" y="42" width="120" height="32" fill="#111827"/>
       <ellipse cx="42" cy="58" rx="11" ry="6" fill="#fef08a"/><ellipse cx="78" cy="58" rx="11" ry="6" fill="#fef08a"/>
       <circle cx="43" cy="58" r="3.5" fill="#111827"/><circle cx="77" cy="58" r="3.5" fill="#111827"/>
       <rect x="0" y="34" width="120" height="8" fill="#ef4444"/>
       <path d="M46 92 Q60 98 74 92" stroke="#111827" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    ),
  },

  // ── CINE Y HÉROES ──
  {
    id: 'hero',
    name: 'Antifaz',
    category: 'Cine y Héroes',
    glow: '#f43f5e',
    svg: wrap(
      '#7e22ce',
      `<circle cx="60" cy="66" r="40" fill="#facc15"/>
       <path d="M18 48 Q60 36 102 48 L96 70 Q60 62 24 70 Z" fill="#111827"/>
       <polygon points="34,54 52,58 38,64" fill="#fff"/><polygon points="86,54 68,58 82,64" fill="#fff"/>
       <path d="M48 84 Q60 92 72 84" stroke="#dc2626" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    ),
  },
  {
    id: 'noir',
    name: 'Detective Noir',
    category: 'Cine y Héroes',
    glow: '#38bdf8',
    svg: wrap(
      '#0f172a',
      `<rect x="14" y="32" width="92" height="10" rx="5" fill="#334155"/>
       <path d="M30 34 L40 12 L80 12 L90 34 Z" fill="#1e293b"/>
       <circle cx="60" cy="70" r="32" fill="#e2e8f0"/>
       <rect x="34" y="58" width="22" height="12" rx="4" fill="#0f172a"/>
       <rect x="64" y="58" width="22" height="12" rx="4" fill="#0f172a"/>
       <rect x="56" y="62" width="8" height="3" fill="#0f172a"/>
       <path d="M50 86 L70 84" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>`,
    ),
  },
  {
    id: 'astro',
    name: 'Astronauta',
    category: 'Cine y Héroes',
    glow: '#0ea5e9',
    svg: wrap(
      '#0369a1',
      `<circle cx="60" cy="64" r="42" fill="#f8fafc"/>
       <rect x="28" y="42" width="64" height="40" rx="20" fill="#0f172a"/>
       <path d="M38 52 Q52 46 66 50" stroke="#38bdf8" stroke-width="4" fill="none" stroke-linecap="round"/>
       <circle cx="78" cy="54" r="4" fill="#38bdf8" opacity="0.8"/>`,
    ),
  },
  {
    id: 'robot',
    name: 'Robot Retro',
    category: 'Cine y Héroes',
    glow: '#6366f1',
    svg: wrap(
      '#4338ca',
      `<line x1="60" y1="12" x2="60" y2="30" stroke="#e0e7ff" stroke-width="5"/>
       <circle cx="60" cy="12" r="6" fill="#f43f5e"/>
       <rect x="24" y="30" width="72" height="66" rx="16" fill="#cbd5e1"/>
       <circle cx="45" cy="56" r="9" fill="#0f172a"/><circle cx="75" cy="56" r="9" fill="#0f172a"/>
       <circle cx="45" cy="56" r="4" fill="#38bdf8"/><circle cx="75" cy="56" r="4" fill="#38bdf8"/>
       <rect x="40" y="76" width="40" height="8" rx="4" fill="#0f172a"/>`,
    ),
  },
  {
    id: 'vampire',
    name: 'Noche Terror',
    category: 'Cine y Héroes',
    glow: '#e11d48',
    svg: wrap(
      '#18181b',
      `<path d="M22 30 Q60 48 98 30 L98 110 L22 110 Z" fill="#e2e8f0"/>
       <path d="M22 30 L60 48 L98 30 L98 10 L22 10 Z" fill="#09090b"/>
       <circle cx="44" cy="64" r="6" fill="#e11d48"/><circle cx="76" cy="64" r="6" fill="#e11d48"/>
       <path d="M44 86 Q60 94 76 86" stroke="#09090b" stroke-width="4" fill="none" stroke-linecap="round"/>
       <polygon points="49,88 53,97 56,89" fill="#fff"/><polygon points="71,88 67,97 64,89" fill="#fff"/>`,
    ),
  },

  // ── ANIMACIÓN Y KIDS ──
  {
    id: 'bear',
    name: 'Osito',
    category: 'Animación y Kids',
    glow: '#34d399',
    svg: wrap(
      '#059669',
      `<circle cx="30" cy="34" r="16" fill="#92400e"/><circle cx="90" cy="34" r="16" fill="#92400e"/>
       <circle cx="30" cy="34" r="8" fill="#d97706"/><circle cx="90" cy="34" r="8" fill="#d97706"/>
       <circle cx="60" cy="68" r="40" fill="#b45309"/>
       <ellipse cx="60" cy="78" rx="18" ry="14" fill="#fde68a"/>
       <circle cx="44" cy="60" r="5.5" fill="#1c1917"/><circle cx="76" cy="60" r="5.5" fill="#1c1917"/>
       <ellipse cx="60" cy="73" rx="6" ry="4.5" fill="#1c1917"/>
       <path d="M52 82 Q60 88 68 82" stroke="#1c1917" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    ),
  },
  {
    id: 'dragon',
    name: 'Dragón',
    category: 'Animación y Kids',
    glow: '#22c55e',
    svg: wrap(
      '#15803d',
      `<polygon points="22,22 44,44 26,56" fill="#fbbf24"/><polygon points="98,22 76,44 94,56" fill="#fbbf24"/>
       <circle cx="60" cy="70" r="38" fill="#4ade80"/>
       <circle cx="44" cy="62" r="8" fill="#fff"/><circle cx="76" cy="62" r="8" fill="#fff"/>
       <circle cx="45" cy="62" r="4" fill="#14532d"/><circle cx="75" cy="62" r="4" fill="#14532d"/>
       <circle cx="52" cy="78" r="2.5" fill="#14532d"/><circle cx="68" cy="78" r="2.5" fill="#14532d"/>
       <path d="M44 90 Q60 98 76 90" stroke="#14532d" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    ),
  },
  {
    id: 'popcorn',
    name: 'Palomitas',
    category: 'Animación y Kids',
    glow: '#f59e0b',
    svg: wrap(
      '#0284c7',
      `<circle cx="42" cy="40" r="14" fill="#fef3c7"/><circle cx="60" cy="34" r="16" fill="#fde68a"/><circle cx="78" cy="40" r="14" fill="#fef3c7"/>
       <polygon points="30,48 90,48 82,108 38,108" fill="#ef4444"/>
       <rect x="46" y="48" width="10" height="60" fill="#fff"/><rect x="66" y="48" width="10" height="60" fill="#fff"/>
       <circle cx="48" cy="72" r="4" fill="#111827"/><circle cx="72" cy="72" r="4" fill="#111827"/>
       <path d="M52 84 Q60 91 68 84" stroke="#111827" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
    ),
  },
  {
    id: 'ghost',
    name: 'Fantasmita',
    category: 'Animación y Kids',
    glow: '#a855f7',
    svg: wrap(
      '#6d28d9',
      `<path d="M26 112 L26 60 A34 34 0 0 1 94 60 L94 112 L82 100 L70 112 L60 100 L50 112 L38 100 Z" fill="#ffffff"/>
       <circle cx="47" cy="62" r="6" fill="#1e1b4b"/><circle cx="73" cy="62" r="6" fill="#1e1b4b"/>
       <ellipse cx="60" cy="76" rx="6" ry="7" fill="#ec4899"/>`,
    ),
  },
  {
    id: 'unicorn',
    name: 'Unicornio',
    category: 'Animación y Kids',
    glow: '#ec4899',
    svg: wrap(
      '#db2777',
      `<polygon points="60,8 50,42 70,42" fill="#fde047"/>
       <circle cx="60" cy="72" r="36" fill="#fff"/>
       <circle cx="46" cy="66" r="5.5" fill="#1f2937"/><circle cx="74" cy="66" r="5.5" fill="#1f2937"/>
       <ellipse cx="38" cy="76" rx="6" ry="4" fill="#f9a8d4"/><ellipse cx="82" cy="76" rx="6" ry="4" fill="#f9a8d4"/>
       <path d="M52 84 Q60 91 68 84" stroke="#1f2937" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
    ),
  },
]

export const AVATAR_CATEGORIES = ['Los clásicos', 'Cine y Héroes', 'Animación y Kids'] as const

export const GLOW_COLORS = [
  '#38bdf8',
  '#f43f5e',
  '#34d399',
  '#a855f7',
  '#f59e0b',
  '#ec4899',
  '#6366f1',
  '#22c55e',
] as const

export function getAvatarDataUri(avatarId?: string, customAvatar?: string): string {
  if (customAvatar) return customAvatar
  const found = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0]
  return `data:image/svg+xml;utf8,${encodeURIComponent(found.svg)}`
}
