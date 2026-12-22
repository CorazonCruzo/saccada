/**
 * Synthesizes a subtle, resonant brass-and-stone mechanical detent click
 * when turning the Atlantis astrolabe dial. Pure WebAudio, zero audio files.
 */

let sharedCtx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null
  try {
    sharedCtx ??= new AudioContext()
    if (sharedCtx.state === 'suspended') void sharedCtx.resume().catch(() => {})
    return sharedCtx
  } catch {
    return null
  }
}

export function playBrassDetent(enabled = true, volumePercent = 70): void {
  if (!enabled || volumePercent <= 0) return
  const ctx = getCtx()
  if (!ctx) return

  const now = ctx.currentTime
  const gainScale = Math.min(1, Math.max(0.05, (volumePercent / 100) ** 2)) * 0.085

  // Two delicate brass partials + one low stone seating thump
  const partials: Array<[number, number, number]> = [
    [1480, 1.0, 0.055],
    [2910, 0.42, 0.036],
    [320, 0.65, 0.028],
  ]

  for (const [freq, weight, decay] of partials) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + decay)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(gainScale * weight, now + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + decay + 0.01)
  }
}
