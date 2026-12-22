import { expect, it } from 'vitest'

/**
 * tsconfig.core.json already rejects browser globals and packages. This covers
 * what types cannot see: hidden clocks, randomness and bare imports.
 */
const sources = Object.entries(import.meta.glob<string>(['./**/*.ts', '!./**/*.test.ts'], { query: '?raw', import: 'default', eager: true }))
  .map(([file, source]) => [file, source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')] as const)

it('sees every module', () => {
  const files = sources.map(([file]) => file)
  for (const name of ['types', 'clock', 'stimulus', 'emdrMachine', 'consent', 'labRecord', 'recovery', 'exportJson', 'index']) {
    expect(files).toContain(`./${name}.ts`)
  }
})

it.each(sources)('%s takes time, randomness and the environment as arguments', (_, source) => {
  expect(source).not.toMatch(/\bDate\s*\.\s*now\b|\bnew\s+Date\b|\bDate\s*\(|\bperformance\b|\bMath\s*\.\s*random\b|\bcrypto\b|\bIntl\b/)
  expect(source).not.toMatch(/\b(?:window|document|navigator|globalThis|localStorage|indexedDB|process)\b/)
  expect(source).not.toMatch(/@ts-|:\s*any\b|\bas any\b/)
})

it.each(sources)('%s imports only its neighbours', (_, source) => {
  const imports = [...source.matchAll(/\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(?\s*['"]([^'"]+)['"]/g)].map(match => match[1] ?? match[2])
  for (const path of imports) expect(path).toMatch(/^\.\/[a-zA-Z]+$/)
})
