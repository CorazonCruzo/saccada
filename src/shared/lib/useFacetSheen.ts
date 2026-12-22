import { useEffect } from 'react'
import { isAtlantis } from '@/shared/config/edition'

const FACET_SELECTOR =
  '.practice-card, .emdr-horizon, .quick-controls button, .tools .theme-action, .instrument .expand, [data-slot=button]:is([data-variant=default], [data-variant=outline])'

/**
 * Gives chamfered Atlantis optical relics and cards reactive cursor-tracked
 * metallic light sheen (`--mx`, `--my`) and subtle 3D micro-tilt (`--rx`, `--ry`)
 * using one passive delegated pointer listener with zero React re-renders.
 */
export function useFacetSheen() {
  useEffect(() => {
    if (!isAtlantis || typeof window === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    if (window.matchMedia?.('(hover: none)').matches) return

    let activeEl: HTMLElement | null = null

    const clear = () => {
      if (!activeEl) return
      activeEl.style.removeProperty('--mx')
      activeEl.style.removeProperty('--my')
      activeEl.style.removeProperty('--rx')
      activeEl.style.removeProperty('--ry')
      activeEl.removeAttribute('data-lit')
      activeEl = null
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>(FACET_SELECTOR) : null
      if (target !== activeEl) clear()
      if (!target) return

      activeEl = target
      const rect = target.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
      const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
      target.style.setProperty('--mx', `${(nx * 100).toFixed(1)}%`)
      target.style.setProperty('--my', `${(ny * 100).toFixed(1)}%`)
      // Subtle 3D spatial micro-tilt for relic cards
      if (target.classList.contains('practice-card')) {
        target.style.setProperty('--rx', `${((0.5 - ny) * 6.5).toFixed(2)}deg`)
        target.style.setProperty('--ry', `${((nx - 0.5) * 7.5).toFixed(2)}deg`)
      }
      target.setAttribute('data-lit', 'true')
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerleave', clear, { passive: true })
    window.addEventListener('blur', clear)
    return () => {
      clear()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', clear)
      window.removeEventListener('blur', clear)
    }
  }, [])
}
