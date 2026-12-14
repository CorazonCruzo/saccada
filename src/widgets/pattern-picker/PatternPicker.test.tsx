import { fireEvent, render, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { allPatterns, trataka } from '@/entities/pattern'
import { PatternPicker } from './PatternPicker'

afterEach(() => localStorage.clear())

it('keeps favorites across visits, independent of selection and category', () => {
  const select = vi.fn()
  const initial = render(<PatternPicker onSelect={select} />)
  fireEvent.click(initial.getByRole('button', { name: /Favorites · Trataka/ }))
  expect(select).not.toHaveBeenCalled()
  initial.unmount()

  const view = render(<PatternPicker onSelect={select} />)
  expect(view.getAllByRole('article')).toHaveLength(allPatterns.length)
  fireEvent.click(view.getByRole('button', { name: 'Sleep' }))
  expect(view.getAllByRole('article')).toHaveLength(1)
  fireEvent.click(view.getByRole('button', { name: 'Favorites' }))
  const favorite = within(view.getByRole('article'))
  fireEvent.click(favorite.getByText('Trataka'))
  expect(select).toHaveBeenCalledWith(trataka)
  fireEvent.click(favorite.getByRole('button', { pressed: true }))
  expect(view.getByRole('status')).toBeInTheDocument()
  view.unmount()
})

it('shows the original name and opens details without starting or changing a practice', () => {
  const select = vi.fn()
  const view = render(<PatternPicker onSelect={select} />)
  const card = within(view.getAllByRole('article')[0])
  expect(card.getByText(trataka.nameDevanagari)).toHaveAttribute('lang', 'sa')
  expect(card.getByText('Preliminary')).toBeInTheDocument()
  fireEvent.click(card.getByRole('button', { name: 'Show more · Trataka' }))
  expect(view.getByRole('dialog')).toHaveAccessibleName('Trataka')
  expect(select).not.toHaveBeenCalled()
  view.unmount()
})
