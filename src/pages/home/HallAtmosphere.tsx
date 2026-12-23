import { useEffect, useRef } from 'react'
import type { BinduColorToken } from '@/shared/config/palette'

interface HallAtmosphereProps {
  tone: BinduColorToken
  fireStyle?: string
  active: boolean
}

type RGB = [number, number, number]

interface Palette {
  primary: RGB
  secondary: RGB
  mote: RGB
}

const PALETTES: Record<BinduColorToken, Palette> = {
  saffron: { primary: [255, 178, 86], secondary: [78, 218, 204], mote: [255, 228, 160] },
  teal: { primary: [82, 226, 212], secondary: [242, 198, 124], mote: [176, 248, 238] },
  lotus: { primary: [242, 134, 174], secondary: [248, 204, 136], mote: [255, 218, 232] },
  indigo: { primary: [138, 162, 255], secondary: [88, 212, 220], mote: [204, 220, 255] },
}

const FIRE_PALETTES: Record<string, Palette> = {
  helios: { primary: [255, 182, 82], secondary: [68, 214, 202], mote: [255, 230, 158] },
  spire: { primary: [52, 244, 196], secondary: [164, 88, 255], mote: [188, 255, 236] },
  sun: { primary: [255, 168, 58], secondary: [255, 114, 42], mote: [255, 234, 164] },
  bonfire: { primary: [255, 138, 52], secondary: [242, 194, 96], mote: [255, 212, 138] },
  candle: { primary: [255, 194, 96], secondary: [88, 166, 245], mote: [255, 236, 178] },
}

function paletteFor(tone: BinduColorToken, fireStyle?: string): Palette {
  if (fireStyle && FIRE_PALETTES[fireStyle]) return FIRE_PALETTES[fireStyle]
  return PALETTES[tone]
}

interface Mote {
  x: number
  y: number
  z: number // 0.22 (far) .. 1.0 (near foreground)
  size: number
  speed: number
  drift: number
  phase: number
  warm: boolean
}

function makeMotes(count: number): Mote[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i * 0.6180339887) % 1
    const b = (i * 0.3819660113 + 0.13) % 1
    const z = 0.24 + ((i * 0.731) % 0.76)
    return {
      x: a,
      y: b,
      z,
      size: 0.9 + z * 2.2,
      speed: 0.0045 + z * 0.0105,
      drift: (i % 2 === 0 ? 1 : -1) * (0.005 + (i % 5) * 0.0024),
      phase: i * 1.93,
      warm: i % 3 !== 0,
    }
  })
}

const MOTES = makeMotes(44)

function lerpRgb(cur: RGB, dst: RGB, k: number) {
  cur[0] += (dst[0] - cur[0]) * k
  cur[1] += (dst[1] - cur[1]) * k
  cur[2] += (dst[2] - cur[2]) * k
}

/**
 * Brings the Atlantis sanctuary background alive while preserving calm gaze clarity:
 * - practice-reactive sanctuary aura that smoothly crossfades as you spin the astrolabe,
 * - soft cathedral volumetric light shafts shifting with 3D parallax,
 * - gentle waterline horizon mist,
 * - living flooded-floor reflections & wide caustic ripples,
 * - 3D depth-layered floating motes synced to `--px`/`--py`.
 */
export function HallAtmosphere({ tone, fireStyle, active }: HallAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const targetRef = useRef<Palette>(paletteFor(tone, fireStyle))

  useEffect(() => {
    targetRef.current = paletteFor(tone, fireStyle)
  }, [tone, fireStyle])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !active || typeof window === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const host = canvas.closest<HTMLElement>('.quick-practice')
    let width = 0
    let height = 0
    let raf = 0

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      width = Math.max(1, Math.round(rect.width))
      height = Math.max(1, Math.round(rect.height))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
    }

    resize()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    observer?.observe(canvas)

    const initial = targetRef.current
    const curPrimary: RGB = [...initial.primary]
    const curSecondary: RGB = [...initial.secondary]
    const curMote: RGB = [...initial.mote]

    const start = performance.now()
    let prevNow = start

    const render = (now: number) => {
      if (document.hidden) {
        prevNow = now
        raf = requestAnimationFrame(render)
        return
      }

      const dt = Math.min(0.1, Math.max(0.001, (now - prevNow) / 1000))
      prevNow = now
      const t = Math.max(0, (now - start) / 1000)
      const mix = 1 - Math.exp(-dt * 3.4)
      const target = targetRef.current
      lerpRgb(curPrimary, target.primary, mix)
      lerpRgb(curSecondary, target.secondary, mix)
      lerpRgb(curMote, target.mote, mix)

      const daylight = document.documentElement.classList.contains('light')
      const px = parseFloat(host?.style.getPropertyValue('--px') || '0') || 0
      const py = parseFloat(host?.style.getPropertyValue('--py') || '0') || 0

      ctx.clearRect(0, 0, width, height)

      const r1 = Math.round(curPrimary[0])
      const g1 = Math.round(curPrimary[1])
      const b1 = Math.round(curPrimary[2])
      const r2 = Math.round(curSecondary[0])
      const g2 = Math.round(curSecondary[1])
      const b2 = Math.round(curSecondary[2])
      const rm = Math.round(curMote[0])
      const gm = Math.round(curMote[1])
      const bm = Math.round(curMote[2])

      const cx = width * 0.5 + px * 16
      const orbY = height * 0.37 + py * 9
      const waterY = height * 0.605
      const breathe = 0.5 + 0.5 * Math.sin(t * 0.7)

      ctx.save()
      ctx.globalCompositeOperation = daylight ? 'source-over' : 'screen'

      // 1. Reactive sanctuary ambient aura breathing behind the astrolabe
      const auraR = Math.min(width * 0.44, height * 0.48) * (0.95 + 0.07 * breathe)
      const aura = ctx.createRadialGradient(cx, orbY, auraR * 0.08, cx, orbY, auraR)
      const auraPeak = (daylight ? 0.14 : 0.16) * (0.86 + 0.14 * breathe)
      aura.addColorStop(0, `rgba(${r1},${g1},${b1},${auraPeak})`)
      aura.addColorStop(0.45, `rgba(${r2},${g2},${b2},${auraPeak * 0.52})`)
      aura.addColorStop(1, `rgba(${r2},${g2},${b2},0)`)
      ctx.fillStyle = aura
      ctx.fillRect(cx - auraR, orbY - auraR, auraR * 2, auraR * 2)

      // 2. Five silky-soft volumetric cathedral light shafts (stretched radial gradients = zero hard edges)
      const shaftCount = 5
      for (let i = 0; i < shaftCount; i++) {
        const idx = i - 2 // -2 .. +2
        const angle = idx * 0.21 + Math.sin(t * 0.17 + i * 1.6) * 0.032 - px * 0.045
        const isCenter = idx === 0
        const shaftAlpha = (daylight ? 0.14 : 0.115) * (isCenter ? 1.15 : 0.8) * (0.76 + 0.24 * Math.sin(t * 0.38 + i * 1.4))
        const halfW = width * (isCenter ? 0.115 : 0.082)
        const halfH = height * 0.48
        const originX = cx + idx * width * 0.06 - px * 9
        const midY = height * 0.34
        const [sr, sg, sb] = i % 2 === 0 ? [r2, g2, b2] : [r1, g1, b1]

        ctx.save()
        ctx.translate(originX, midY)
        ctx.rotate(-angle)
        ctx.scale(halfW, halfH)
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
        grad.addColorStop(0, `rgba(${sr},${sg},${sb},${shaftAlpha})`)
        grad.addColorStop(0.45, `rgba(${sr},${sg},${sb},${shaftAlpha * 0.45})`)
        grad.addColorStop(1, `rgba(${sr},${sg},${sb},0)`)
        ctx.fillStyle = grad
        ctx.fillRect(-1, -1, 2, 2)
        ctx.restore()
      }

      // 3. Delicate drifting horizon mist right across the waterline
      const mistH = height * 0.12
      const mistShift = Math.sin(t * 0.24) * width * 0.035 - px * 12
      const mist = ctx.createRadialGradient(
        cx + mistShift, waterY, width * 0.04,
        cx + mistShift, waterY, width * 0.48,
      )
      const mistAlpha = (daylight ? 0.13 : 0.11) * (0.85 + 0.15 * Math.sin(t * 0.5))
      mist.addColorStop(0, `rgba(${r2},${g2},${b2},${mistAlpha})`)
      mist.addColorStop(0.45, `rgba(${r1},${g1},${b1},${mistAlpha * 0.45})`)
      mist.addColorStop(1, `rgba(${r2},${g2},${b2},0)`)
      ctx.save()
      ctx.translate(0, waterY)
      ctx.scale(1, mistH / (width * 0.48))
      ctx.translate(0, -waterY)
      ctx.fillStyle = mist
      ctx.fillRect(0, waterY - width * 0.48, width, width * 0.96)
      ctx.restore()

      // 4. Living flooded temple floor: central reflection column + wide caustic ribbons + water rings
      const waterDepth = height - waterY
      if (waterDepth > 24) {
        // 4a. Central shimmering reflection column
        const bands = 22
        for (let i = 0; i < bands; i++) {
          const frac = i / (bands - 1)
          const depthEase = frac * frac
          const y = waterY + 4 + depthEase * waterDepth * 0.9
          const sway = Math.sin(t * (1.2 + frac * 0.7) + i * 1.43) * (10 + frac * 28)
          const halfW = (width * 0.08 + frac * width * 0.2) * (0.74 + 0.26 * Math.sin(t * 0.9 + i * 2.1))
          const thick = 1.2 + frac * 3.0
          const shimmer = 0.48 + 0.52 * Math.sin(t * 1.85 + i * 2.3)
          const alpha = (daylight ? 0.18 : 0.25) * (1 - frac * 0.78) * shimmer
          const [wr, wg, wb] = i % 3 === 0 ? [r2, g2, b2] : [r1, g1, b1]
          const rx = cx + sway - px * (6 + frac * 22)

          const lg = ctx.createLinearGradient(rx - halfW, y, rx + halfW, y)
          lg.addColorStop(0, `rgba(${wr},${wg},${wb},0)`)
          lg.addColorStop(0.3, `rgba(${wr},${wg},${wb},${alpha * 0.65})`)
          lg.addColorStop(0.5, `rgba(${Math.min(255, wr + 45)},${Math.min(255, wg + 40)},${Math.min(255, wb + 32)},${alpha})`)
          lg.addColorStop(0.7, `rgba(${wr},${wg},${wb},${alpha * 0.65})`)
          lg.addColorStop(1, `rgba(${wr},${wg},${wb},0)`)

          ctx.fillStyle = lg
          ctx.fillRect(rx - halfW, y - thick * 0.5, halfW * 2, thick)
        }

        // 4b. Wide flanking water caustic ripples catching temple colonnade light
        const caustics = 14
        for (let i = 0; i < caustics; i++) {
          const side = i % 2 === 0 ? -1 : 1
          const row = Math.floor(i / 2) / 6 // 0..1
          const y = waterY + 10 + row * row * waterDepth * 0.86
          const baseOffset = width * (0.19 + (i % 3) * 0.1 + row * 0.08)
          const drift = Math.sin(t * (0.75 + row * 0.45) + i * 1.9) * (16 + row * 22)
          const rx = cx + side * baseOffset + drift - px * (10 + row * 24)
          const halfW = width * (0.045 + row * 0.065)
          const thick = 1.0 + row * 2.0
          const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.5 + i * 2.7))
          const alpha = (daylight ? 0.11 : 0.15) * (1 - row * 0.72) * pulse
          const [cr, cg, cb] = i % 3 === 0 ? [r1, g1, b1] : [r2, g2, b2]

          const cgGrad = ctx.createLinearGradient(rx - halfW, y, rx + halfW, y)
          cgGrad.addColorStop(0, `rgba(${cr},${cg},${cb},0)`)
          cgGrad.addColorStop(0.5, `rgba(${cr},${cg},${cb},${alpha})`)
          cgGrad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`)
          ctx.fillStyle = cgGrad
          ctx.fillRect(rx - halfW, y - thick * 0.5, halfW * 2, thick)
        }

        // 4c. Slow concentric perspective ripples spreading across the water surface
        for (let i = 0; i < 3; i++) {
          const phase = (((t * 0.14 + i / 3) % 1) + 1) % 1
          const rxRad = Math.max(1, width * (0.09 + phase * 0.36))
          const ryRad = Math.max(1, rxRad * 0.085)
          const rippleY = waterY + 10 + phase * waterDepth * 0.22
          const alpha = (daylight ? 0.14 : 0.18) * Math.sin(phase * Math.PI) * (1 - phase * 0.35)
          ctx.strokeStyle = `rgba(${r2},${g2},${b2},${alpha})`
          ctx.lineWidth = 1.15
          ctx.beginPath()
          ctx.ellipse(cx - px * (6 + phase * 12), rippleY, rxRad, ryRad, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
      }

      // 5. 3D depth-layered floating motes (parallax scales strongly with depth z)
      for (const m of MOTES) {
        const yFrac = (m.y - t * m.speed) % 1
        const normY = yFrac < 0 ? yFrac + 1 : yFrac
        const normX = (m.x + Math.sin(t * 0.32 + m.phase) * 0.028 + t * m.drift * 0.14) % 1
        const xBase = (normX < 0 ? normX + 1 : normX) * width
        const yBase = normY * height * 0.88

        const mx = xBase + px * m.z * 34
        const my = yBase + py * m.z * 20

        const edgeFade = Math.sin(normY * Math.PI) * Math.min(1, Math.min(mx, width - mx) / 50)
        const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * (0.85 + m.z * 0.85) + m.phase))
        const alpha = (daylight ? 0.45 : 0.62) * (0.35 + 0.65 * m.z) * edgeFade * twinkle
        if (alpha <= 0.015) continue

        const [mr, mg, mb] = m.warm ? [rm, gm, bm] : [r2, g2, b2]
        const rad = m.size * 2.8
        const mgGrad = ctx.createRadialGradient(mx, my, 0, mx, my, rad)
        mgGrad.addColorStop(0, `rgba(${Math.min(255, mr + 30)},${Math.min(255, mg + 30)},${Math.min(255, mb + 24)},${alpha})`)
        mgGrad.addColorStop(0.38, `rgba(${mr},${mg},${mb},${alpha * 0.48})`)
        mgGrad.addColorStop(1, `rgba(${mr},${mg},${mb},0)`)
        ctx.fillStyle = mgGrad
        ctx.beginPath()
        ctx.arc(mx, my, rad, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()
      raf = requestAnimationFrame(render)
    }

    raf = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(raf)
      observer?.disconnect()
    }
  }, [active])

  return <canvas ref={canvasRef} className="hall-atmosphere" aria-hidden="true" />
}
