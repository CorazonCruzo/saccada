import type { StimulusParams } from './types'

const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/

/** A full timestamp with a time zone. Without the zone its meaning would depend on the device. */
export function isIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && ISO_TIMESTAMP.test(value) && Number.isFinite(Date.parse(value))
}

export function assertIsoTimestamp(value: unknown, name: string): void {
  if (!isIsoTimestamp(value)) throw new RangeError(`${name} must be an ISO timestamp with a time zone`)
}

export function isIntegerBetween(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max
}

export function isDistress(value: unknown): value is number {
  return isIntegerBetween(value, 0, 10)
}

export function isChange(value: unknown): value is number {
  return isIntegerBetween(value, -3, 3)
}

/** The parameters that define the motion itself. */
export type MotionParams = Pick<StimulusParams, 'trajectory' | 'passesPerSet' | 'cycleDurationMs' | 'amplitude' | 'visualScale'>

export function isValidMotion({ trajectory, passesPerSet, cycleDurationMs, amplitude, visualScale }: MotionParams): boolean {
  return (trajectory === 'horizontal' || trajectory === 'diagonal' || trajectory === 'vertical') &&
    Number.isSafeInteger(passesPerSet) && passesPerSet >= 1 &&
    Number.isFinite(cycleDurationMs) && cycleDurationMs > 0 &&
    Number.isFinite(amplitude) && amplitude >= 0 && amplitude <= 1 &&
    Number.isFinite(visualScale) && visualScale > 0
}

export function assertValidMotion(params: MotionParams): void {
  if (!isValidMotion(params)) throw new RangeError('Invalid stimulus parameters')
}
