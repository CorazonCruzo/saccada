import { useRef, useEffect, useCallback } from 'react'
import { type PatternConfig, type BackgroundPatternId, type BackgroundRotation, isPracticeScene } from '@/entities/pattern'
import { useSessionStore } from '@/entities/session'
import { isAtlantis } from '@/shared/config/edition'
import { setupCanvas } from '@/shared/lib/canvas'
import { PracticeBackground, useAnimationLoop, type FrameInfo } from '@/features/animation'
import { type AudioEngine } from '@/features/audio'
import { createEdgeDetector } from '@/features/haptics'

interface SessionPlayerProps {
  pattern: PatternConfig
  isPlaying: boolean
  speed?: number
  /** Ref-based speed multiplier read every frame (bypasses React render cycle) */
  speedMultiplierRef?: React.RefObject<number>
  visualScale?: number
  backgroundPattern?: BackgroundPatternId
  backgroundRotation?: BackgroundRotation
  audioEngine?: AudioEngine | null
  soundEnabled?: boolean
  hapticEnabled?: boolean
  onDotMove?: (dotX: number, dotY: number, canvasW: number, canvasH: number, phaseIndex: number, phaseType: 'movement' | 'fixation' | 'eyes-closed') => void
  className?: string
}

export function SessionPlayer({
  pattern,
  isPlaying,
  speed = 1,
  speedMultiplierRef,
  visualScale = 1,
  backgroundPattern,
  backgroundRotation,
  audioEngine = null,
  soundEnabled = false,
  hapticEnabled = false,
  onDotMove,
  className,
}: SessionPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const edgeDetectorRef = useRef(createEdgeDetector())
  const star = useSessionStore(s => s.fireStyle === 'helios' || s.fireStyle === 'sun')
  // The star is a small texture. Supersampling the transparent space around
  // it is expensive on phones. Leave any line art at its own resolution.
  const starLayer = isAtlantis && pattern.visual === 'flame' && star &&
    (backgroundPattern === 'zen' || isPracticeScene(backgroundPattern))
  const maxDpr = starLayer ? 1.5 : Infinity

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    // The opening dialog scales from 95%. Measure layout before transforms.
    const handleResize = () => setupCanvas(canvas, container.clientWidth, container.clientHeight, maxDpr)
    handleResize()
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setupCanvas(canvas, width, height, maxDpr)
    })
    observer.observe(container)
    // Pixel density can change even when the CSS dimensions stay the same.
    window.addEventListener('resize', handleResize)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', handleResize)
    }
  }, [maxDpr])

  // Per-frame callback: audio pan/pitch sync + haptic edge detection + dot position forwarding
  const onFrame = useCallback((info: FrameInfo) => {
    if (audioEngine && soundEnabled) {
      audioEngine.setPan(info.dotXNormalized)
      audioEngine.setPitchBend(info.dotYNormalized)
      audioEngine.setPulseSpeed(speed * (speedMultiplierRef?.current ?? 1))
    }
    // Follow the axis the dot actually travels along. A fixed gaze has no edges.
    if (hapticEnabled && pattern.trajectory !== 'fixation') {
      edgeDetectorRef.current(pattern.trajectory === 'vertical' ? info.dotYNormalized : info.dotXNormalized)
    }
    onDotMove?.(info.dotX, info.dotY, info.canvasW, info.canvasH, info.phaseIndex, info.phaseType)
  }, [audioEngine, soundEnabled, speed, speedMultiplierRef, hapticEnabled, pattern.trajectory, onDotMove])

  // Trataka without sound: keep flame visible during eyes-closed (no audio bell to signal)
  const keepVisualDuringEyesClosed = pattern.visual === 'flame' && !soundEnabled

  useAnimationLoop(canvasRef, pattern, isPlaying, speed, visualScale, onFrame, speedMultiplierRef, backgroundPattern, backgroundRotation, keepVisualDuringEyesClosed)

  // Tab visibility: pause/resume audio when tab is hidden/shown
  useEffect(() => {
    if (!audioEngine || !soundEnabled) return

    const handleVisibility = () => {
      if (document.hidden) {
        audioEngine.pause()
      } else if (isPlaying) {
        audioEngine.resume()
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [audioEngine, soundEnabled, isPlaying])

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ position: 'relative', overflow: 'hidden', width: '100%', height: '100%', background: 'var(--player-background, var(--saccada-bg-canvas))' }}
    >
      {isPracticeScene(backgroundPattern) && (
        <PracticeBackground scene={backgroundPattern} pattern={pattern} rotation={backgroundRotation} playing={isPlaying} scale={visualScale} />
      )}
      <canvas ref={canvasRef} style={{ display: 'block', position: 'relative' }} />
    </div>
  )
}
