import { useEffect, useRef } from 'react'

interface P {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  tw: number
}

/**
 * Fondo de constelaciones: puntos a la deriva unidos por líneas cuando están
 * cerca; el cursor los atrae y los ilumina. Ligero para hardware modesto.
 */
export function Constellation() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const mouse = { x: -9999, y: -9999 }
    let w = 0
    let h = 0
    let pts: P[] = []
    let raf = 0
    let hue = 210
    let sat = 0
    const LINK = 130
    const LINK2 = LINK * LINK
    const MOUSE_R = 180
    const MOUSE_R2 = MOUSE_R * MOUSE_R

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5)
      w = innerWidth
      h = innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.min(72, Math.floor((w * h) / 18000))
      pts = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: Math.random() * 1.4 + 0.5,
        tw: Math.random() * Math.PI * 2,
      }))
    }

    const frame = (t: number) => {
      // tono suave hacia --tint sin forzar getComputedStyle cada frame
      const target = parseFloat(document.documentElement.style.getPropertyValue('--tint'))
      const goal = Number.isNaN(target) ? -1 : target
      if (goal < 0) sat += (0 - sat) * 0.05
      else {
        sat += (70 - sat) * 0.05
        let diff = ((goal - hue + 540) % 360) - 180
        hue = (hue + diff * 0.05 + 360) % 360
      }
      const line = (a: number) => `hsla(${hue},${sat}%,80%,${a})`
      ctx.clearRect(0, 0, w, h)
      for (const p of pts) {
        if (!reduce) {
          p.x += p.vx
          p.y += p.vy
          if (p.x < 0 || p.x > w) p.vx *= -1
          if (p.y < 0 || p.y > h) p.vy *= -1
          const dx = mouse.x - p.x
          const dy = mouse.y - p.y
          const d2 = dx * dx + dy * dy
          if (d2 < MOUSE_R2 && d2 > 1) {
            const d = Math.sqrt(d2)
            p.x += (dx / d) * 0.35
            p.y += (dy / d) * 0.35
          }
        }
      }
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const d2 = dx * dx + dy * dy
          if (d2 < LINK2) {
            const d = Math.sqrt(d2)
            const mx = (a.x + b.x) * 0.5 - mouse.x
            const my = (a.y + b.y) * 0.5 - mouse.y
            const near = mx * mx + my * my < MOUSE_R2
            const alpha = (1 - d / LINK) * (near ? 0.55 : 0.16)
            ctx.strokeStyle = near ? line(alpha * 1.4) : `rgba(255,255,255,${alpha})`
            ctx.lineWidth = 0.7
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }
      }
      for (const p of pts) {
        const tw = 0.55 + 0.45 * Math.sin(t / 900 + p.tw)
        ctx.fillStyle = sat > 5 ? line(0.35 + 0.5 * tw) : `rgba(255,255,255,${0.35 + 0.5 * tw})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(frame)
    }

    const move = (e: PointerEvent) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
    }
    const leave = () => {
      mouse.x = mouse.y = -9999
    }
    const vis = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) raf = requestAnimationFrame(frame)
    }

    resize()
    raf = requestAnimationFrame(frame)
    addEventListener('resize', resize)
    addEventListener('pointermove', move)
    addEventListener('pointerleave', leave)
    document.addEventListener('visibilitychange', vis)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      removeEventListener('pointermove', move)
      removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 -z-0 h-full w-full" aria-hidden />
}
