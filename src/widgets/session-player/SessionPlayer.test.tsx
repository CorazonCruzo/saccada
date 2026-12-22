import { render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { trataka } from '@/entities/pattern'
import { isAtlantis } from '@/shared/config/edition'
import { SessionPlayer } from './SessionPlayer'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it.runIf(isAtlantis)('limits only the star layer on HiDPI screens and preserves CSS coordinates', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(844)
  vi.stubGlobal('devicePixelRatio', 3)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const view = render(<SessionPlayer pattern={trataka} isPlaying={false} backgroundPattern="zen" />)
  const canvas = view.container.querySelector('canvas')!
  expect([canvas.width, canvas.height]).toEqual([585, 1266])
  expect([canvas.style.width, canvas.style.height]).toEqual(['390px', '844px'])
  view.rerender(<SessionPlayer pattern={trataka} isPlaying={false} backgroundPattern="mandala" />)
  expect([canvas.width, canvas.height]).toEqual([1170, 2532])
  view.unmount()
})

it('fills the preview even when its dialog opens at 95% scale and then resizes', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(348)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(176)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(0, 0, 348 * 0.95, 176 * 0.95))
  let resize: (width: number) => void
  const disconnect = vi.fn()
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: (entries: { contentRect: DOMRect }[]) => void) {
      resize = width => callback([{ contentRect: new DOMRect(0, 0, width, 176) }])
    }
    observe() {}
    disconnect = disconnect
  })

  const { container, unmount } = render(<SessionPlayer pattern={trataka} isPlaying={false} />)
  const canvas = container.querySelector('canvas')!
  expect(canvas.width).toBe(348)
  expect(canvas.height).toBe(176)
  resize!(458)
  expect(canvas.width).toBe(458)
  unmount()
  expect(disconnect).toHaveBeenCalled()
})
