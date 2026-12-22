/**
 * Haptic feedback utility. Uses Vibration API.
 * Graceful no-op on iOS and desktop.
 */

export function canVibrate(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'vibrate' in navigator &&
    (navigator.maxTouchPoints > 0 || 'ontouchstart' in globalThis)
  )
}

const EDGE_MS = 15
const EYES_CLOSE_MS = 60
const EYES_OPEN_PATTERN = [50, 120, 50]
const EYES_OPEN_MS = EYES_OPEN_PATTERN.reduce((sum, ms) => sum + ms, 0)

/** Until this moment an eyes signal is playing. Timestamps come from performance.now(). */
let eyesSignalEndsAt = 0

/**
 * Short pulse when the dot turns at an edge. A new vibrate() call replaces the
 * one in progress, so the edge gives way to a signal meant for closed eyes.
 */
export function pulseEdge(): void {
  if (canVibrate() && performance.now() >= eyesSignalEndsAt) navigator.vibrate(EDGE_MS)
}

/** One long pulse: close your eyes. */
export function pulseEyesClose(): void {
  if (!canVibrate()) return
  eyesSignalEndsAt = performance.now() + EYES_CLOSE_MS
  navigator.vibrate(EYES_CLOSE_MS)
}

/** Two pulses: open your eyes. Told apart from closing without looking. */
export function pulseEyesOpen(): void {
  if (!canVibrate()) return
  eyesSignalEndsAt = performance.now() + EYES_OPEN_MS
  navigator.vibrate(EYES_OPEN_PATTERN)
}

/** @deprecated Kept for compatibility. Use pulseEyesClose() or pulseEyesOpen(). */
export function pulseTransition(): void {
  if (canVibrate()) navigator.vibrate(40)
}

/** A turn closer to the centre than this is not an edge. */
const EDGE_MIN_OFFSET = 0.15
/** Shorter travel between two turns is jitter. */
const EDGE_MIN_TRAVEL = 0.1
/**
 * Patterns biased up or down turn near the centre on their short side when the
 * figure is small. There a long travel is what identifies the edge.
 */
const SHORT_SIDE_MIN_OFFSET = 0.05
const SHORT_SIDE_MIN_TRAVEL = 0.25
/** How far the dot must move back before the turn is confirmed. */
const TURN_HYSTERESIS = 0.002

/**
 * Fires one edge pulse each time the dot turns around, whatever the amplitude.
 * Call every animation frame with the position along the main axis (-1..1).
 */
export function createEdgeDetector() {
  let direction: -1 | 0 | 1 = 0
  let extreme = NaN // farthest point in the current direction
  let origin = NaN // previous turn, or the first sample

  return function detect(value: number): void {
    if (!Number.isFinite(value)) return
    if (Number.isNaN(extreme)) {
      extreme = value
      origin = value
      return
    }

    const delta = value - extreme
    if (direction === 0) {
      if (Math.abs(delta) > TURN_HYSTERESIS) {
        direction = delta > 0 ? 1 : -1
        extreme = value
      }
      return
    }
    if (delta * direction >= 0) {
      extreme = value
      return
    }
    if (Math.abs(delta) <= TURN_HYSTERESIS) return

    const offset = Math.abs(extreme)
    const travel = Math.abs(extreme - origin)
    origin = extreme
    extreme = value
    direction = direction === 1 ? -1 : 1

    if (
      (offset > EDGE_MIN_OFFSET && travel >= EDGE_MIN_TRAVEL) ||
      (offset > SHORT_SIDE_MIN_OFFSET && travel > SHORT_SIDE_MIN_TRAVEL)
    ) {
      pulseEdge()
    }
  }
}
