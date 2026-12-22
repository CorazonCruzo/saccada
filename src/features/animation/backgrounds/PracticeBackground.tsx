import { memo, useLayoutEffect, useRef } from 'react'
import { canRotateBackground, type BackgroundRotation, type PatternConfig, type PracticeScene } from '@/entities/pattern'
import { Mandala, LotusRing } from '@/shared/ui/ornaments'
import { isAtlantis } from '@/shared/config/edition'
import { paintSanctum } from './paintSanctum'
import { paintMeridians } from './paintMeridians'
import { paintSilk } from './paintSilk'

interface Props {
  scene: PracticeScene
  pattern: PatternConfig
  rotation?: BackgroundRotation
  playing: boolean
  scale: number
}

/** A separate backdrop keeps the fine lines out of the per-frame stimulus draw. */
export const PracticeBackground = memo(function PracticeBackground({ scene, pattern, rotation, playing, scale }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const ring = canRotateBackground(scene, pattern.trajectory)
  const flame = pattern.visual === 'flame'
  const diameter = scene === 'silk' ? (flame ? 143 : 113) : (flame ? 126 : 100)

  useLayoutEffect(() => {
    const canvas = ref.current
    const parent = canvas?.parentElement
    if (!canvas || !parent) return
    function paint() {
      if (!parent || !canvas) return
      const { clientWidth: w, clientHeight: h } = parent
      if (!w || !h) return
      // Limit the memory of the still layer on large Retina displays.
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4_000_000 / (w * h)))
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.scale(dpr, dpr)
      const dark = document.documentElement.classList.contains('dark')
      if (scene === 'silk') paintSilk(ctx, w, h, pattern.id, dark)
      else if (isAtlantis) paintSanctum(ctx, w, h, pattern, dark, scale)
      else paintMeridians(ctx, w, h, pattern, dark)
    }
    const resize = new ResizeObserver(paint)
    const theme = new MutationObserver(paint)
    resize.observe(parent)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => {
      resize.disconnect()
      theme.disconnect()
    }
  }, [pattern, scene, scale])

  return (
    <div className="practice-scene" data-scene={pattern.id} data-field={scene} aria-hidden="true">
      <canvas ref={ref} />
      {ring && <div className="practice-ring" data-turn={rotation}
        style={{ animationPlayState: playing ? 'running' : 'paused', width: `${Math.min(1.6, scale) * diameter}cqmin` }}>
        {scene === 'silk' ? <LotusRing /> : <Mandala />}
      </div>}
    </div>
  )
})
