import { describe, expect, it } from 'vitest'
import { allPatterns } from '@/entities/pattern'
import { locales, type PatternTranslation } from './types'
import { translations } from './translations'

/** Claims removed in December 2026. The app is a self-help tool, not a treatment. */
const forbiddenClaims = [
  /trauma processing/i,
  /обработк\S* травм/i,
  /dissociation reduction/i,
  /сни(?:жение|жает) (?:\S+ и )?диссоциаци/i,
  /eye health/i,
  /здоровь\S* глаз/i,
  /sleep quality/i,
  /качеств\S* сна/i,
  /not been studied in randomi[sz]ed trials/i,
  /в РКИ не изучалось/i,
]

/**
 * PTSD may only be mentioned as a fact about the therapy (WHO guidelines) in the
 * origins and evidence sections. It must never read as something the app does.
 */
const diagnosis = /ptsd|птср/i

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(strings)
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings)
  return []
}

function promises({ benefits, description, instruction, effect }: Pick<PatternTranslation, 'benefits' | 'description' | 'instruction' | 'effect'>) {
  return [...benefits, description, instruction, effect]
}

describe('benefit chips', () => {
  it.each(allPatterns.map(pattern => [pattern.id, pattern] as const))('%s: the same number everywhere', (id, pattern) => {
    for (const locale of locales) {
      const { benefits } = translations[locale].pattern[id]
      expect(benefits, `${locale}.${id}`).toHaveLength(pattern.benefits.length)
      expect(new Set(benefits).size, `${locale}.${id} repeats a chip`).toBe(benefits.length)
      for (const chip of benefits) expect(chip.trim(), `${locale}.${id}`).not.toBe('')
    }
  })

  it('configs.ts repeats the English chips', () => {
    for (const { id, benefits } of allPatterns) {
      expect(translations.en.pattern[id].benefits, id).toEqual(benefits)
    }
  })
})

describe('no medical promises', () => {
  const sources: [string, unknown][] = [
    ['en', translations.en],
    ['ru', translations.ru],
    ['configs.ts', allPatterns],
  ]

  it.each(sources)('%s has none of the removed claims', (_, source) => {
    const all = strings(source)
    expect(all.length).toBeGreaterThan(100)
    for (const claim of forbiddenClaims) {
      expect(all.filter(text => claim.test(text)), String(claim)).toEqual([])
    }
  })

  it('no practice promises to treat a diagnosis', () => {
    for (const locale of locales) {
      for (const { id } of allPatterns) {
        for (const text of promises(translations[locale].pattern[id])) expect(text, `${locale}.${id}`).not.toMatch(diagnosis)
      }
    }
    for (const pattern of allPatterns) {
      for (const text of promises(pattern)) expect(text, pattern.id).not.toMatch(diagnosis)
    }
  })

  it('every locale reports the 2025 pilot trial for both bilateral practices', () => {
    for (const locale of locales) {
      for (const id of ['pralokita', 'emdr_classic']) {
        const text = translations[locale].pattern[id].evidenceDescription ?? ''
        // Bengali uses its own digits.
        expect(text, `${locale}.${id}`).toMatch(/2025|২০২৫/)
        expect(text, `${locale}.${id}`).toMatch(/77|৭৭/)
      }
    }
  })
})
