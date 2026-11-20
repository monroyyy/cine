import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const SEL = 'a[href], button:not([disabled]), input, [tabindex="0"]'

type Dir = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'

function visible(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
}

function move(dir: Dir) {
  const all = [...document.querySelectorAll<HTMLElement>(SEL)].filter(visible)
  if (!all.length) return
  const cur = document.activeElement as HTMLElement | null
  if (!cur || cur === document.body || !all.includes(cur)) {
    all[0].focus()
    return
  }
  const c = cur.getBoundingClientRect()
  const cx = c.left + c.width / 2
  const cy = c.top + c.height / 2
  let best: HTMLElement | null = null
  let bestScore = Infinity
  for (const el of all) {
    if (el === cur) continue
    const r = el.getBoundingClientRect()
    const dx = r.left + r.width / 2 - cx
    const dy = r.top + r.height / 2 - cy
    const [main, side] =
      dir === 'ArrowRight' ? [dx, dy] : dir === 'ArrowLeft' ? [-dx, dy] : dir === 'ArrowDown' ? [dy, dx] : [-dy, dx]
    if (main <= 4) continue
    const score = main + Math.abs(side) * 2.5
    if (score < bestScore) {
      bestScore = score
      best = el
    }
  }
  if (best) {
    best.focus({ preventScroll: true })
    best.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
  }
}

/**
 * Navegación espacial con flechas (modo TV / control remoto) y "/" para buscar.
 * Se desactiva en el reproductor, que tiene sus propios atajos.
 */
export function useKeyboardNav() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (pathname.startsWith('/watch')) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'
      if (e.key === '/' && !typing) {
        e.preventDefault()
        document.querySelector<HTMLInputElement>('input[type=search], input[data-search]')?.focus()
        return
      }
      if (typing || e.altKey || e.ctrlKey || e.metaKey) return
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault()
        move(e.key as Dir)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [pathname])
}
