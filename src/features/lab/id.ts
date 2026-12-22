/** crypto.randomUUID() is missing on plain http, for example on a dev server opened from a phone. */
export function createLabId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
}
