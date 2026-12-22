import { isAtlantis } from '@/shared/config/edition'
import { useRef, useEffect, useCallback } from 'react'
import { type PatternConfig, type Phase, type BackgroundPatternId, type BackgroundRotation, isPracticeScene } from '@/entities/pattern'
import { useSessionStore } from '@/entities/session'
import { type Point } from '@/shared/lib/math'
import { binduColors, daylightBindu } from '@/shared/config/palette'
import { drawBindu } from './drawBindu'
import { drawFire, drawCorona, hasWebglStar, hasWebglAurora } from './drawFire'
import { drawCandle } from './drawCandle'
import { drawFlame, fitFlameScale, flameVisibility } from './drawFlame'
import { drawTrail, type TrailPoint } from './drawTrail'
import { binduOpacity, motionPoint, practiceScale, stimulusScale } from './motion'
import { drawBackground } from './backgrounds'
import { readMandalaColors } from './mandalaColors'

const MANDALA_SPEED = 0.018 / 1000 // radians per millisecond

export interface FrameInfo {
  /** Normalized dot X: -1 (left) to 1 (right). Used for audio pan. */
  dotXNormalized: number
  /** Normalized dot Y: -1 (top) to 1 (bottom). Used for pitch bend. */
  dotYNormalized: number
  /** Dot X in canvas pixels */
  dotX: number
  /** Dot Y in canvas pixels */
  dotY: number
  /** Canvas width in CSS pixels */
  canvasW: number
  /** Canvas height in CSS pixels */
  canvasH: number
  /** Current phase index in the pattern's phases array */
  phaseIndex: number
  /** Current phase type */
  phaseType: 'movement' | 'fixation' | 'eyes-closed'
}

interface AnimationState {
  running: boolean
  /** Accumulated animation time (advances at speed * multiplier rate). Used for dot cycle position. */
  animTime: number
  /** Wall-clock active time (pauses excluded). Used for phase boundaries and session timer sync. */
  realTime: number
  /** Wall-clock timestamp of last rendered frame */
  lastFrameTime: number
  lastFireTick: number
  currentPhaseIndex: number
  /** animTime snapshot at the start of the current phase (for cycle offset) */
  phaseStartAnimTime: number
  trail: TrailPoint[]
  width: number
  height: number
  mandalaAngle: number
  dotXNormalized: number
  /** Cached mandala ring colors read from CSS variables */
  mandalaRing1: string
  mandalaRing2: string
}

interface AnimationRefs {
  pattern: PatternConfig
  speed: number
  speedMultiplierRef: React.RefObject<number> | null
  visualScale: number
  backgroundPattern: BackgroundPatternId
  backgroundRotation: BackgroundRotation
  keepVisualDuringEyesClosed: boolean
  onFrame: ((info: FrameInfo) => void) | null
  state: AnimationState
}

export function useAnimationLoop(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  pattern: PatternConfig,
  isPlaying: boolean,
  speed: number = 1,
  visualScale: number = 1,
  onFrame?: (info: FrameInfo) => void,
  speedMultiplierRef?: React.RefObject<number>,
  backgroundPattern: BackgroundPatternId = 'mandala',
  backgroundRotation: BackgroundRotation = 'cw',
  keepVisualDuringEyesClosed: boolean = false,
) {
  const refs = useRef<AnimationRefs>({
    pattern,
    speed,
    speedMultiplierRef: speedMultiplierRef ?? null,
    visualScale,
    backgroundPattern,
    backgroundRotation,
    keepVisualDuringEyesClosed: false,
    onFrame: onFrame ?? null,
    state: {
      running: false,
      animTime: 0,
      realTime: 0,
      lastFrameTime: 0,
      lastFireTick: -1,
      currentPhaseIndex: 0,
      phaseStartAnimTime: 0,
      trail: [],
      width: 0,
      height: 0,
      mandalaAngle: 0,
      dotXNormalized: 0,
      mandalaRing1: '#c4956a',
      mandalaRing2: '#e8a838',
    },
  })
  const rafId = useRef(0)

  // Update refs without re-render
  refs.current.pattern = pattern
  refs.current.speed = speed
  refs.current.speedMultiplierRef = speedMultiplierRef ?? null
  refs.current.visualScale = visualScale
  refs.current.backgroundPattern = backgroundPattern
  refs.current.backgroundRotation = backgroundRotation
  refs.current.keepVisualDuringEyesClosed = keepVisualDuringEyesClosed
  refs.current.onFrame = onFrame ?? null

  const render = useCallback(function drawFrame() {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { pattern: pat, speed: spd, speedMultiplierRef: mulRef, visualScale: vsRaw, state } = refs.current
    const vs = practiceScale(pat, vsRaw)
    // setupCanvas stores the unscaled dimensions, including fractional pixels.
    const w = parseFloat(canvas.style.width)
    const h = parseFloat(canvas.style.height)

    const dotScale = stimulusScale(w, h, vs)
    const now = performance.now()
    if (!state.running) return

    // Two clocks:
    // - realTime: wall-clock active time (drives phase boundaries, syncs with session timer)
    // - animTime: speed-adjusted time (drives dot movement cycle within phases)
    const multiplier = mulRef?.current ?? 1
    const frameDelta = now - state.lastFrameTime
    state.lastFrameTime = now
    state.realTime += frameDelta
    state.animTime += frameDelta * spd * multiplier

    // Determine current phase using realTime (phase durations are wall-clock)
    const rt = state.realTime
    const prevPhaseIndex = state.currentPhaseIndex
    let phaseTimeAccum = 0
    let phaseElapsed = 0
    let activePhase: Phase = pat.phases[0]

    for (let i = 0; i < pat.phases.length; i++) {
      const phaseDur = pat.phases[i].duration
      if (rt < phaseTimeAccum + phaseDur) {
        phaseElapsed = rt - phaseTimeAccum
        activePhase = pat.phases[i]
        state.currentPhaseIndex = i
        break
      }
      phaseTimeAccum += phaseDur
      // If we've gone past all phases, loop back
      if (i === pat.phases.length - 1) {
        const totalDur = pat.phases.reduce((sum, p) => sum + p.duration, 0)
        const loopedRt = rt % totalDur
        // Recalculate with looped time
        let acc2 = 0
        for (let j = 0; j < pat.phases.length; j++) {
          const pd = pat.phases[j].duration
          if (loopedRt < acc2 + pd) {
            phaseElapsed = loopedRt - acc2
            activePhase = pat.phases[j]
            state.currentPhaseIndex = j
            break
          }
          acc2 += pd
        }
      }
    }

    // Snapshot animTime on phase transitions (for cycle offset)
    if (state.currentPhaseIndex !== prevPhaseIndex) {
      state.phaseStartAnimTime = state.animTime
    }

    // Compute dot position (trajectory scales with visualScale)
    // Cycle position uses speed-adjusted time within the current phase
    let dotPos: Point
    if (activePhase.type === 'movement' && pat.cycleDuration) {
      const animPhaseElapsed = state.animTime - state.phaseStartAnimTime
      const cycleMs = pat.cycleDuration
      const cycleT = (animPhaseElapsed % cycleMs) / cycleMs
      const boundary = Math.min(phaseElapsed, activePhase.duration - phaseElapsed)
      dotPos = motionPoint(pat, cycleT, w, h, vs, 18 * dotScale, boundary)
    } else {
      // Fixation or eyes-closed: center
      dotPos = { x: w / 2, y: h / 2 }
    }

    // Expose normalized positions for audio (-1..1)
    state.dotXNormalized = w > 0 ? (dotPos.x / w) * 2 - 1 : 0
    const dotYNormalized = h > 0 ? (dotPos.y / h) * 2 - 1 : 0
    if (refs.current.onFrame) {
      refs.current.onFrame({
        dotXNormalized: state.dotXNormalized,
        dotYNormalized,
        dotX: dotPos.x,
        dotY: dotPos.y,
        canvasW: w,
        canvasH: h,
        phaseIndex: state.currentPhaseIndex,
        phaseType: activePhase.type,
      })
    }

    // Drop old samples after a resize, a suspended tab or a change of scale.
    const lifetime = Math.min(215, (pat.cycleDuration ?? 0) / (8 * spd))
    if (w !== state.width || h !== state.height || frameDelta > 100) {
      state.trail.length = 0
      state.width = w
      state.height = h
    }
    while (state.trail.length && rt - state.trail[0].time >= lifetime) state.trail.shift()
    if (activePhase.type === 'movement') state.trail.push({ ...dotPos, time: rt })

    // Update background rotation
    const bgRot = refs.current.backgroundRotation
    if (bgRot !== 'none') {
      state.mandalaAngle += MANDALA_SPEED * frameDelta * (bgRot === 'ccw' ? -1 : 1)
    }

    // === RENDER ===
    const daylight = isAtlantis && document.documentElement.classList.contains('light')
    const color = (daylight ? daylightBindu : binduColors)[pat.binduColor]
    const bgId = refs.current.backgroundPattern

    const style = isAtlantis && pat.visual === 'flame' ? useSessionStore.getState().fireStyle : 'candle'
    const separateBackground = isPracticeScene(bgId) || bgId === 'zen'
    const gpuFire = ((style === 'helios' || style === 'sun') && hasWebglStar())
      || (style === 'spire' && hasWebglAurora())
    // CPU-rendered fires update at 30 Hz; WebGL2 stars & aurora run at full native refresh rate.
    if (style !== 'candle' && separateBackground && !gpuFire) {
      const tick = Math.floor(rt * 30 / 1000)
      if (state.lastFireTick === tick) {
        rafId.current = requestAnimationFrame(drawFrame)
        return
      }
      state.lastFireTick = tick
    } else {
      state.lastFireTick = -1
    }

    // 1. Clear
    ctx.clearRect(0, 0, w, h)

    // 2. Background (scale relative to viewport, then user scale)
    // Brighter in small previews, subtler in fullscreen sessions
    if (!separateBackground && w > 0 && h > 0) {
      const bgScale = Math.min(w, h) / 350 * vs
      const bgOpacity = h < 400 ? 0.25 : 0.15
      drawBackground(bgId, ctx, w / 2, h / 2, state.mandalaAngle, rt, bgOpacity, bgScale, state.mandalaRing1, state.mandalaRing2, color)
    }

    // 3. Trail (only for moving patterns)
    if (pat.trajectory !== 'fixation' && state.trail.length > 1) {
      drawTrail(ctx, state.trail, color, dotScale, rt, lifetime)
    }

    // 4. Bindu or Flame (scale relative to viewport, boosted on small screens)
    if (pat.visual === 'flame') {
      // Silent previews keep burning. Only fade at the bell, including on repeat.
      const visibility = refs.current.keepVisualDuringEyesClosed || rt < pat.phases[0].duration
        ? 1
        : flameVisibility(phaseElapsed, activePhase.type === 'eyes-closed')
      if (style === 'candle') {
        if (isAtlantis) {
          const size = Math.min(256 * dotScale, Math.min(w, h) * .78)
          drawCandle(ctx, dotPos.x, dotPos.y, rt / 1000, fitFlameScale(dotScale, dotPos.y), visibility, daylight, size)
        } else {
          drawFlame(ctx, dotPos.x, dotPos.y, rt / 1000, fitFlameScale(dotScale, dotPos.y), visibility)
        }
      } else {
        const size = Math.min(230 * dotScale, Math.min(w, h) * .72)
        drawFire(ctx, style, dotPos.x, dotPos.y, rt / 1000, size, visibility, daylight)
      }
    } else {
      const dimFactor = binduOpacity(pat, state.currentPhaseIndex, phaseElapsed, rt)
      const beatTime = pat.audioConfig.rhythmBPM ? state.animTime : rt
      const pulsePhase = beatTime * 2 * Math.PI * (pat.audioConfig.rhythmBPM ?? 15) / 60_000
      if (isAtlantis && useSessionStore.getState().fieryBindu) {
        drawCorona(ctx, dotPos.x, dotPos.y, 16 * dotScale, rt / 1000, dimFactor)
      }
      drawBindu(ctx, dotPos.x, dotPos.y, color, pulsePhase, 16 * dotScale, dimFactor, daylight)
    }

    // Continue loop
    rafId.current = requestAnimationFrame(drawFrame)
  }, [canvasRef])

  // Start/stop based on isPlaying
  useEffect(() => {
    const state = refs.current.state

    if (isPlaying) {
      if (!state.running) {
        state.running = true
        state.lastFrameTime = performance.now()
        state.trail = []
        const [c1, c2] = readMandalaColors()
        state.mandalaRing1 = c1
        state.mandalaRing2 = c2
      }
      rafId.current = requestAnimationFrame(render)
    } else {
      state.running = false
      cancelAnimationFrame(rafId.current)
    }

    return () => {
      cancelAnimationFrame(rafId.current)
    }
  }, [isPlaying, render])

  // Reset when pattern changes
  useEffect(() => {
    const state = refs.current.state
    state.animTime = 0
    state.realTime = 0
    state.lastFireTick = -1
    state.phaseStartAnimTime = 0
    state.lastFrameTime = performance.now()
    state.currentPhaseIndex = 0
    state.trail = []
  }, [pattern.id])

  useEffect(() => {
    refs.current.state.trail.length = 0
  }, [visualScale])

  // Read mandala colors from CSS vars on mount and when theme class changes
  useEffect(() => {
    const [c1, c2] = readMandalaColors()
    refs.current.state.mandalaRing1 = c1
    refs.current.state.mandalaRing2 = c2

    const observer = new MutationObserver(() => {
      const [nc1, nc2] = readMandalaColors()
      refs.current.state.mandalaRing1 = nc1
      refs.current.state.mandalaRing2 = nc2
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  return {
    getCurrentPhaseIndex: () => refs.current.state.currentPhaseIndex,
    getElapsed: () => refs.current.state.realTime,
  }
}
