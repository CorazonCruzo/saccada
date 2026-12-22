import { useRef, type HTMLAttributes, type PointerEvent } from 'react'

/** Horizontal dragging turns the outer ring. Vertical touch stays with the page. */
export function useDialSwipe(step: (direction: -1 | 1) => void): HTMLAttributes<HTMLDivElement> {
  const contact = useRef<{ id: number; x: number; y: number } | null>(null)
  const dragged = useRef(false)

  function finish(e: PointerEvent<HTMLDivElement>) {
    if (contact.current?.id !== e.pointerId) return
    const dx = e.clientX - contact.current.x
    const dy = e.clientY - contact.current.y
    contact.current = null
    e.currentTarget.style.removeProperty('--drag')
    delete e.currentTarget.dataset.dragging
    if (e.type === 'pointerup' && Math.abs(dx) > Math.max(36, Math.abs(dy) * 1.25)) {
      dragged.current = true
      step(dx < 0 ? 1 : -1)
    }
  }

  return {
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0) return
      dragged.current = false
      contact.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
      // A short press must still click the original button or radio.
      if (e.target instanceof Element) e.target.setPointerCapture(e.pointerId)
    },
    onPointerMove(e) {
      if (contact.current?.id !== e.pointerId) return
      const dx = e.clientX - contact.current.x
      if (Math.abs(dx) < 7 && !dragged.current) return
      dragged.current = true
      e.currentTarget.dataset.dragging = 'true'
      e.currentTarget.style.setProperty('--drag', Math.max(-30, Math.min(30, dx * .22)) + 'deg')
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture: finish,
    onClickCapture(e) {
      if (!dragged.current || !e.detail) return
      e.stopPropagation()
      e.preventDefault()
    },
    onKeyDown(e) {
      if (e.target instanceof HTMLInputElement || e.altKey || e.metaKey || e.ctrlKey) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        step(e.key === 'ArrowLeft' ? -1 : 1)
      }
    },
  }
}
