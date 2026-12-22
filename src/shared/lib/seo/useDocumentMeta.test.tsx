import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useLocaleStore } from '@/shared/lib/i18n/store'
import { pageMeta, type PageKey } from './pageMeta'
import { useDocumentMeta } from './useDocumentMeta'
import indexHtml from '../../../../index.html?raw'

const pages = Object.keys(pageMeta) as PageKey[]
const texts = pages.flatMap(page => [pageMeta[page].en, pageMeta[page].ru].map(meta => ({ page, ...meta })))
const description = () => document.querySelector('meta[name="description"]')!.getAttribute('content')

beforeEach(() => {
  document.head.innerHTML = '<title>old</title><meta name="description" content="old">'
  act(() => useLocaleStore.setState({ locale: 'ru' }))
})

describe('useDocumentMeta', () => {
  it('follows the page and the language', () => {
    const { rerender, unmount } = renderHook(({ page }) => useDocumentMeta(page), { initialProps: { page: 'emdr' as PageKey } })
    expect(document.title).toBe(pageMeta.emdr.ru.title)
    expect(description()).toBe(pageMeta.emdr.ru.description)

    rerender({ page: 'about' })
    expect(document.title).toBe(pageMeta.about.ru.title)

    act(() => useLocaleStore.setState({ locale: 'de' }))
    expect(document.title).toBe(pageMeta.about.en.title)
    expect(description()).toBe(pageMeta.about.en.description)

    unmount()
    expect(document.title).toBe(pageMeta.home.en.title)
  })

  it('starts from what index.html says', () => {
    const page = new DOMParser().parseFromString(indexHtml, 'text/html')
    expect(page.title).toBe(pageMeta.home.en.title)
    expect(page.querySelector('meta[name="description"]')!.getAttribute('content')).toBe(pageMeta.home.en.description)
  })
})

describe('texts for search engines', () => {
  it.each(texts)('$title: promises nothing about health', ({ title, description: text }) => {
    expect(`${title} ${text}`).not.toMatch(/therap|heal|cure|treat|trauma|anxiety|ptsd|терапи|лечит|лечени|исцел|травм|тревог|птср/i)
  })

  it('has a title and a description of its own for every page', () => {
    expect(new Set(texts.map(text => text.title)).size).toBe(texts.length)
    expect(new Set(texts.map(text => text.description)).size).toBe(texts.length)
    for (const text of texts) expect(text.description.length, text.title).toBeLessThanOrEqual(170)
  })
})
