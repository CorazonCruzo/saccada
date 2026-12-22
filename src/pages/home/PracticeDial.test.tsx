import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { allPatterns, canRotateBackground, trataka } from '@/entities/pattern'
import { useSessionStore } from '@/entities/session'
import { PracticeDial } from './PracticeDial'

vi.mock('./GazePath', () => ({ GazePath: () => null }))

function DialWithSelection({ onPreview }: { onPreview: () => void }) {
  const index = useSessionStore(s => allPatterns.indexOf(s.selectedPattern))
  return <PracticeDial index={index} paused={false} onPreview={onPreview} />
}

function dial() {
  const preview = vi.fn()
  const { container } = render(<DialWithSelection onPreview={preview} />)
  return { container, preview }
}

afterEach(() => {
  cleanup()
  useSessionStore.setState(useSessionStore.getInitialState())
})

describe('Practice dial', () => {
  it('maps the twelve stops in library order and selects a practice without opening the preview', () => {
    const { preview } = dial()
    const stops = screen.getAllByRole('radio')
    expect(stops.map(stop => stop.getAttribute('value'))).toEqual(allPatterns.map(p => p.id))
    fireEvent.click(stops[2])
    expect(useSessionStore.getState().selectedPattern).toBe(allPatterns[2])
    expect(preview).not.toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('button')[1])
    expect(preview).toHaveBeenCalledOnce()
  })

  it('wraps backwards, with a way back even when the next practice has a plain background', () => {
    const { container } = dial()
    fireEvent.click(screen.getAllByRole('button')[0])
    expect(useSessionStore.getState().selectedPattern).toBe(allPatterns.at(-1))
    act(() => useSessionStore.getState().setBackgroundPattern('zen'))
    expect(container.querySelector('.mandala')).toBeNull()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    fireEvent.click(screen.getAllByRole('button')[2])
    expect(useSessionStore.getState().selectedPattern).toBe(trataka)
    expect(screen.getAllByRole('radio')[0]).toBeChecked()
  })

  it('respects saved silk backgrounds and the selected direction', () => {
    const state = useSessionStore.getState()
    state.setBackgroundPattern('silk')
    state.setBackgroundRotation('ccw')
    state.selectPattern(allPatterns[1])
    expect(useSessionStore.getState().backgroundPattern).toBe('dial')
    state.selectPattern(trataka)
    expect(useSessionStore.getState()).toMatchObject({ backgroundPattern: 'silk', backgroundRotation: 'ccw' })
  })

  it.each(['dial', 'silk'] as const)('only offers rotation where there is a ring on %s', scene => {
    expect(canRotateBackground(scene, 'horizontal')).toBe(false)
    expect(canRotateBackground(scene, 'diagonal')).toBe(false)
    expect(canRotateBackground(scene, 'fixation')).toBe(true)
    expect(canRotateBackground(scene, 'circular')).toBe(true)
  })
})
