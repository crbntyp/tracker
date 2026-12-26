// Weights are always stored in kilograms. Units only change what is shown.

export type Unit = 'kg' | 'lbs' | 'st'

export const LB_PER_KG = 2.2046226218

export const UNITS: Record<Unit, { name: string; perKg: number; step: number; major: number; middle: number }> = {
  // step: one tick on the dial, in the unit's own numbers.
  // major / middle: a longer line every this many ticks.
  kg: { name: 'kilograms', perKg: 1, step: 0.1, major: 10, middle: 5 },
  lbs: { name: 'pounds', perKg: LB_PER_KG, step: 0.2, major: 5, middle: 5 },
  st: { name: 'stone', perKg: LB_PER_KG, step: 0.2, major: 5, middle: 5 },
}

export const MIN_KG = 20
export const MAX_KG = 400

export const clampKg = (kg: number) => Math.min(MAX_KG, Math.max(MIN_KG, kg))
export const toUnit = (kg: number, unit: Unit) => kg * UNITS[unit].perKg
export const fromUnit = (value: number, unit: Unit) => Math.round((value / UNITS[unit].perKg) * 100) / 100

const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toFixed(1)

function stoneParts(kg: number): [stone: number, pounds: string] {
  // Round first, so 13.99 lb becomes the next stone and never '14.0 lb'.
  const pounds = Math.round(kg * LB_PER_KG * 10) / 10
  const stone = Math.floor(pounds / 14 + 1e-9)
  return [stone, oneDecimal(Math.abs(pounds - stone * 14))]
}

/** Just the number, for the big reading: '86.4', or '13 st 8.4'. */
export function readingText(kg: number, unit: Unit): string {
  if (unit !== 'st') return oneDecimal(toUnit(kg, unit))
  const [stone, pounds] = stoneParts(kg)
  return `${stone} st ${pounds}`
}

/** What follows the reading. */
export const readingSuffix = (unit: Unit) => (unit === 'kg' ? 'kg' : 'lb')

export const weightText = (kg: number, unit: Unit) => `${readingText(kg, unit)} ${readingSuffix(unit)}`

/** For calendar cells, where there is room for about six narrow characters. */
export function tinyWeight(kg: number, unit: Unit): string {
  if (unit !== 'st') return oneDecimal(toUnit(kg, unit))
  const [stone, pounds] = stoneParts(kg)
  const whole = Math.round(Number(pounds))
  return whole === 14 ? `${stone + 1}st0` : `${stone}st${whole}`
}

/** A difference. Nobody says 'I lost 0 stone 3', so stone uses pounds. */
export const changeText = (kg: number, unit: Unit) => `${oneDecimal(Math.abs(toUnit(kg, unit)))} ${readingSuffix(unit)}`

/** The label under a long tick. `value` is in the unit's own numbers. */
export function tickText(value: number, unit: Unit): string {
  const whole = Math.round(value)
  if (unit !== 'st') return String(whole)
  return whole % 14 === 0 ? `${whole / 14}st` : String(whole % 14)
}

/** Reads what someone typed. Returns kg, or null if it isn't a usable weight. */
export function parseWeight(text: string, unit: Unit): number | null {
  const numbers = text.replace(/,/g, '.').match(/\d+(\.\d+)?/g)?.map(Number)
  if (!numbers?.length) return null
  const value = unit === 'st' ? numbers[0]! * 14 + (numbers[1] ?? 0) : numbers[0]!
  const kg = fromUnit(value, unit)
  return kg >= MIN_KG && kg <= MAX_KG ? kg : null
}

/** Older rows could be saved in pounds. */
export const storedToKg = (value: number, unit?: string) => (unit === 'lbs' ? value / LB_PER_KG : value)
