/** +2, 0, −1: with a real minus, not a hyphen. */
export function formatChange(value: number): string {
  return value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0'
}
