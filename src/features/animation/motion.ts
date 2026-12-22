import type { PatternConfig } from '@/entities/pattern'
import { getTrajectoryPosition } from '@/shared/lib/math'

const enlarged = new Set(['sleep_rem', 'trataka', 'alokita', 'sachi', 'pralokita', 'emdr_classic', 'emdr_diagonal', 'anuvritta'])

export function practiceScale(pattern: PatternConfig, scale: number) {
  return enlarged.has(pattern.id) ? scale * 1.5 : scale
}

export function stimulusScale(width: number, height: number, scale: number) {
  return Math.max(.85, Math.min(width, height) / 700 * scale)
}

function smoothStep(progress: number) {
  const t = Math.min(1, Math.max(0, progress))
  return t * t * (3 - 2 * t)
}

/** Fade from the current brightness at the bell, including when the cycle repeats. */
export function binduOpacity(pattern: PatternConfig, index: number, phaseMs: number, elapsed: number) {
  const { phases } = pattern
  let brightness = 1
  if (pattern.id === 'nimilita') {
    // The first two fixation phases gradually dim over a minute.
    brightness = .85 - .5 * Math.min(elapsed / 60_000, 1)
  } else if (pattern.id === 'sama') {
    brightness = .9 + .1 * Math.sin(elapsed * Math.PI / 2000)
  }
  const closed = phases[index].type === 'eyes-closed'
  const previous = phases[(index + phases.length - 1) % phases.length]
  if (!closed && (elapsed === phaseMs || previous.type !== 'eyes-closed')) return brightness
  const fade = smoothStep(phaseMs / 900)
  return .15 + (brightness - .15) * (closed ? 1 - fade : fade)
}

/** Fit the whole orbit at once. Clamping individual samples would make
 * the target stick at the edges and throw the sound out of sync. */
export function motionPoint(
  pattern: PatternConfig, cycle: number, width: number, height: number,
  scale: number, margin: number, timeFromBoundary: number,
) {
  const { trajectory, trajectoryParams } = pattern
  const point = getTrajectoryPosition(cycle, trajectory, trajectoryParams)
  const cx = width / 2
  const cy = height / 2
  if (!trajectoryParams.amplitude) return { x: cx, y: cy }
  const extentX = trajectoryParams.amplitude
  const extentY = trajectoryParams.amplitude * (trajectory === 'figure8' ? .45 : 1)
    + (trajectoryParams.bias ? .25 : 0)
  const radiusX = Math.min(Math.max(0, cx - margin) / extentX, scale * Math.min(cx * 1.5, Math.max(cx, cy)))
  const radiusY = Math.min(Math.max(0, cy - margin) / extentY, scale * Math.min(cy * 1.5, Math.max(cx, cy)))
  const circle = trajectory === 'circular' ? Math.min(radiusX, radiusY) : null

  // Ease away from and back to fixation without shifting phase or bell times.
  const ease = smoothStep(timeFromBoundary / 420)
  return {
    x: cx + point.x * (circle ?? radiusX) * ease,
    y: cy + point.y * (circle ?? radiusY) * ease,
  }
}
