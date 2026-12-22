import { useEffect, useEffectEvent, useRef } from 'react'
import {
  createEdgeDetectorState, createFrameStats, evaluateStimulus, recordFrameDelta, stepEdgeDetector, summarizeFrameStats,
  type SetEnding, type StimulusParams,
} from '@/core'
import type { BilateralTimbre } from '@/entities/pattern'
import { drawBindu, drawTrail, stimulusScale } from '@/features/animation'
import type { AudioEngine } from '@/features/audio'
import { acquireKeepAwake, subscribeBackground, triggerEdgeHaptic } from '@/platform'
import { setupCanvas } from '@/shared/lib/canvas'
import type { SetMeasurements } from './sessionController'
import { BINDU_HEX, audioConfigFor, gainFor, type EmdrBinduPreset } from './settings'

/** The dot waits in the centre while the eyes find it and the sound fades in. */
export const LEAD_IN_MS = 1200
/**
 * No frames for this long means the set was not on the screen: the laptop
 * slept, the system covered the app. Passes nobody saw must not be counted.
 */
export const STALL_MS = 1000

const STOP_FADE_S = 0.06
/** Long enough for that fade, and well inside the lead-in. */
const SOUND_DELAY_MS = 120
const DOT_RADIUS = 16
const MAX_DPR = 2

interface ActiveSetProps {
  params: Readonly<StimulusParams>
  volume: number
  timbre: BilateralTimbre
  binduPreset: EmdrBinduPreset
  engine: AudioEngine
  label: string
  attach: (stop: (ending: SetEnding) => void) => () => void
  onEnd: (ending: SetEnding, passesDone: number, measured: SetMeasurements) => void
}

function drawPracticeBackdrop(
  ctx: CanvasRenderingContext2D,
  backgroundId: string,
  width: number,
  height: number,
  x: number,
  y: number,
  xNorm: number,
  yNorm: number,
  reachX: number,
  reachY: number,
  trajectory: StimulusParams['trajectory'],
  amplitude: number,
  now: number,
  colorHex: string,
) {
  if (backgroundId === 'none') return

  const cx = width / 2
  const cy = height / 2

  if (backgroundId === 'depth') {
    // Calm slow-breathing abyssal aura that gently follows the bindu sweep (~8% peak)
    const breathe = 0.85 + 0.15 * Math.sin(now * 0.00085)
    const auraR = Math.min(width, height) * 0.48 * breathe
    const grad = ctx.createRadialGradient(x, y, 0, x, y, auraR)
    grad.addColorStop(0, 'rgba(66, 194, 186, 0.085)')
    grad.addColorStop(0.45, 'rgba(232, 188, 118, 0.038)')
    grad.addColorStop(1, 'rgba(8, 14, 19, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, width, height)

    // Subtle temple horizon glow along the center line
    const hGrad = ctx.createLinearGradient(0, cy, width, cy)
    hGrad.addColorStop(0, 'rgba(130, 214, 204, 0)')
    hGrad.addColorStop(0.5, 'rgba(130, 214, 204, 0.065)')
    hGrad.addColorStop(1, 'rgba(130, 214, 204, 0)')
    ctx.fillStyle = hGrad
    ctx.fillRect(0, cy - 0.5, width, 1)
    return
  }

  if (backgroundId === 'horizon') {
    // Ultra-fine engraved astrolabe axis + two diamond reversal beacons at exact amplitude
    const dx = trajectory === 'vertical' ? 0 : amplitude * reachX
    const dy = trajectory === 'horizontal' ? 0 : trajectory === 'vertical' ? amplitude * reachY : -amplitude * reachY
    const x1 = cx - dx
    const y1 = cy - dy
    const x2 = cx + dx
    const y2 = cy + dy

    ctx.save()
    const lineGrad = ctx.createLinearGradient(x1, y1, x2, y2)
    lineGrad.addColorStop(0, 'rgba(147, 211, 199, 0.24)')
    lineGrad.addColorStop(0.5, 'rgba(235, 197, 140, 0.14)')
    lineGrad.addColorStop(1, 'rgba(147, 211, 199, 0.24)')
    ctx.strokeStyle = lineGrad
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()

    // Center crosshair hairline
    ctx.strokeStyle = 'rgba(235, 197, 140, 0.18)'
    ctx.beginPath()
    ctx.moveTo(cx, cy - 6)
    ctx.lineTo(cx, cy + 6)
    ctx.stroke()

    // Two chamfered diamond edge markers that softly brighten as the bindu nears each turn
    const axisVal = trajectory === 'vertical' ? yNorm : xNorm
    const nearStart = Math.max(0, -axisVal / Math.max(0.01, amplitude))
    const nearEnd = Math.max(0, axisVal / Math.max(0.01, amplitude))
    const drawDiamond = (px: number, py: number, proximity: number) => {
      const r = 5.5 + proximity * 1.6
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(Math.PI / 4)
      ctx.strokeStyle = colorHex
      ctx.globalAlpha = 0.24 + proximity * 0.44
      ctx.lineWidth = 1.25
      ctx.strokeRect(-r / 2, -r / 2, r, r)
      if (proximity > 0.72) {
        ctx.fillStyle = colorHex
        ctx.globalAlpha = (proximity - 0.72) * 0.9
        ctx.fillRect(-r / 3, -r / 3, (r * 2) / 3, (r * 2) / 3)
      }
      ctx.restore()
    }
    drawDiamond(x1, y1, nearStart)
    drawDiamond(x2, y2, nearEnd)
    ctx.restore()
  }
}

/**
 * One set, full screen: a dot, nothing else. It starts when mounted and ends
 * exactly once. All motion, pan and edges come from evaluateStimulus() and
 * stepEdgeDetector(); nothing here re-renders while the set runs.
 */
export function ActiveSet({ params, volume, timbre, binduPreset, engine, label, attach, onEnd }: ActiveSetProps) {
  const surfaceRef = useRef<HTMLButtonElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stopRef = useRef(() => {})
  const report = useEffectEvent(onEnd)
  const register = useEffectEvent(attach)

  useEffect(() => {
    const surface = surfaceRef.current
    const canvas = canvasRef.current
    if (!surface || !canvas) return

    let width = 0
    let height = 0
    let dot = 1
    // Half of the path along each axis, with room for the glow.
    let reachX = 0
    let reachY = 0
    const resize = () => {
      width = surface.clientWidth
      height = surface.clientHeight
      setupCanvas(canvas, width, height, MAX_DPR)
      dot = stimulusScale(width, height, 1) * params.visualScale
      reachX = Math.max(0, width / 2 - DOT_RADIUS * 1.4 * dot)
      reachY = Math.max(0, height / 2 - DOT_RADIUS * 1.4 * dot)
    }
    resize()

    const dotColor = BINDU_HEX[binduPreset] ?? BINDU_HEX.saffron
    const stats = createFrameStats()
    const trail: { x: number; y: number; time: number }[] = []
    const trailMs = Math.min(215, params.cycleDurationMs / 8)
    let edges = createEdgeDetectorState(params.trajectory)
    let passesDone = 0
    let startAt = NaN
    let lastFrame = NaN
    let raf = 0
    let over = false
    const cleanups: (() => void)[] = []

    function tearDown() {
      over = true
      cancelAnimationFrame(raf)
      for (const cleanup of cleanups.splice(0)) cleanup()
    }

    function end(ending: SetEnding) {
      if (over) return
      tearDown()
      const { p95Ms, over33MsRatio, gapCount } = summarizeFrameStats(stats)
      const peak = evaluateStimulus(params.cycleDurationMs / 4, params)
      report(ending, passesDone, {
        amplitudePx: Math.round(Math.hypot(peak.xNorm * reachX, peak.yNorm * reachY)),
        screenPx: [Math.round(width), Math.round(height)],
        frameP95Ms: Math.round(p95Ms * 10) / 10,
        framesOver33MsRatio: Math.round(over33MsRatio * 10_000) / 10_000,
        frameGapCount: gapCount,
      })
    }

    const ctx = canvas.getContext('2d')

    // The timestamp is performance.now() taken at the start of the frame. It is
    // steadier than calling it here, after other callbacks have run.
    function frame(now: number) {
      if (over || !ctx) return
      if (!(now - lastFrame <= STALL_MS)) {
        if (lastFrame > startAt) return end('system')
        startAt = now + LEAD_IN_MS // the first frame, or a stall before the movement
      }
      if (lastFrame >= startAt) recordFrameDelta(stats, now - lastFrame)
      lastFrame = now

      const sample = evaluateStimulus(now - startAt, params)
      passesDone = sample.completedPasses
      const step = stepEdgeDetector(edges, sample)
      edges = step.state
      // After dropped frames several edges can arrive at once: one pulse is enough.
      if (step.edges.length) {
        if (params.hapticEnabled) triggerEdgeHaptic()
        if (params.soundEnabled) engine.triggerBilateralEdge?.(step.edges[0])
      }
      if (params.soundEnabled) engine.setPan(sample.pan)

      const x = width / 2 + sample.xNorm * reachX
      const y = height / 2 + sample.yNorm * reachY
      while (trail.length && now - trail[0].time >= trailMs) trail.shift()
      trail.push({ x, y, time: now })
      ctx.clearRect(0, 0, width, height)
      drawPracticeBackdrop(
        ctx, params.backgroundId, width, height, x, y, sample.xNorm, sample.yNorm,
        reachX, reachY, params.trajectory, params.amplitude, now, dotColor,
      )
      drawTrail(ctx, trail, dotColor, dot, now, trailMs)
      drawBindu(ctx, x, y, dotColor, 0, DOT_RADIUS * dot, Math.min(1, 1 - (startAt - now) / LEAD_IN_MS))

      if (sample.isComplete) end('done')
      else raf = requestAnimationFrame(frame)
    }

    const stop = () => end('user')
    const interrupt = () => end('system')
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || !['Escape', ' ', 'Enter'].includes(event.key)) return
      event.preventDefault()
      stop()
    }
    stopRef.current = stop
    cleanups.push(register(end), acquireKeepAwake(), subscribeBackground(interrupt))
    window.addEventListener('resize', resize)
    window.addEventListener('keydown', onKey)
    cleanups.push(() => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', onKey)
    })
    if (params.soundEnabled) {
      engine.init()
      // The ear test may still be playing. It goes silent first, then its nodes are replaced.
      engine.stop(STOP_FADE_S)
      const start = setTimeout(() => {
        engine.setVolume(gainFor(volume))
        engine.start(audioConfigFor(params, timbre))
      }, SOUND_DELAY_MS)
      cleanups.push(() => clearTimeout(start), engine.onInterrupted(interrupt), () => engine.stop(STOP_FADE_S))
    }
    // Without a canvas, or already in the background, there is nothing to follow.
    if (!ctx || document.hidden) interrupt()
    else raf = requestAnimationFrame(frame)

    return tearDown
  }, [params, volume, timbre, binduPreset, engine])

  return (
    <div className="dark">
      <button ref={surfaceRef} type="button" autoFocus aria-label={label}
        className="session-field fixed inset-0 z-50 block size-full cursor-none touch-none outline-none! select-none"
        onPointerDown={() => stopRef.current()} onClick={() => stopRef.current()}>
        <canvas ref={canvasRef} className="block" />
      </button>
    </div>
  )
}
