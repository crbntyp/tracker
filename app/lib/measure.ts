import { commonMeasure } from './common.ts'
import type { Food } from './types.ts'

/** How a food is measured out: what one serving of it is, and whether it pours. */
export type Measure = {
  /** One serving, in grams or millilitres. Missing when nobody has said. */
  serving?: number
  /** What that is, in words: "2 biscuits", "1 slice". */
  words?: string
  isLiquid?: boolean
}

export const foodKey = (food: Pick<Food, 'name' | 'brand'>) => `${food.name}|${food.brand}`.toLowerCase()

export const unitOf = (measure: Measure) => (measure.isLiquid ? 'ml' : 'g')
export const amountText = (measure: Measure, grams: number) => `${grams.toLocaleString('en-GB', { maximumFractionDigits: 1 })} ${unitOf(measure)}`

/** "2 biscuits, 38 g", or just the weight. */
export const servingText = (measure: Measure) =>
  measure.serving === undefined ? '' : [measure.words, amountText(measure, measure.serving)].filter(Boolean).join(', ')

/** The thing itself, if a serving is one of it. "1 slice" is; "2 biscuits" and "0.5 can" aren't. */
function noun({ words }: Measure): string | null {
  if (!words?.startsWith('1 ')) return null
  const rest = words.slice(2).trim().toLowerCase()
  return rest && rest.length <= 12 && !/\d/.test(rest) ? rest : null
}

export function plural(word: string): string {
  if (/^(tbsp|tsp)$/.test(word) || /[^s]s$/.test(word)) return word
  return /(ss|sh|ch|x|potato)$/.test(word) ? `${word}es` : `${word}s`
}

/** Amounts worth one tap. */
export function choices(measure: Measure): { title: string; grams: number }[] {
  const { serving } = measure
  if (serving === undefined) return (measure.isLiquid ? [150, 200, 330, 568] : [50, 100, 150, 200]).map((grams) => ({ title: amountText(measure, grams), grams }))
  const one = noun(measure) ?? 'serving'
  return [
    { title: 'Half', grams: serving / 2 },
    { title: `1 ${one}`, grams: serving },
    ...[2, 3].map((n) => ({ title: `${n} ${plural(one)}`, grams: serving * n })),
  ]
}

/** From what a packet says: "2 biscuits (38 g)", "37.5 gram" or "1 can (330 ml)", beside the same weight as a number. */
export function measureFromLabel(label: string, quantity: number | null, unit: string): Measure {
  const measure: Measure = unit.toLowerCase() === 'ml' || /\d\s*(ml|cl)\b/i.test(label) ? { isLiquid: true } : {}
  if (quantity === null || !(quantity >= 1 && quantity <= 2000)) return measure
  measure.serving = quantity
  const name = label.split('(')[0]!.trim()
  // A bare weight says nothing the number doesn't.
  if (name && name.length <= 30 && /\p{L}/u.test(name) && !/^[\d.,]+\s*(g|gr|gram|grams|ml|cl|l)\.?$/i.test(name)) measure.words = name
  return measure
}

// Kept in this browser beside the log, not inside each food: the server only
// keeps the fields of a food it knows. Without it, amounts still show in grams.
const STORE = 'trckr-measures'
let kept: Record<string, Measure> | null = null

function all(): Record<string, Measure> {
  if (kept) return kept
  try {
    const read: unknown = JSON.parse(localStorage.getItem(STORE) ?? '{}')
    kept = read && typeof read === 'object' ? (read as Record<string, Measure>) : {}
  } catch {
    kept = {}
  }
  return kept
}

export const measureOf = (food: Pick<Food, 'name' | 'brand'>): Measure => all()[foodKey(food)] ?? commonMeasure(food.name, food.brand) ?? {}

export function rememberMeasure(food: Food, measure: Measure) {
  if (JSON.stringify(measure) === JSON.stringify(measureOf(food))) return
  all()[foodKey(food)] = measure
  try {
    localStorage.setItem(STORE, JSON.stringify(all()))
  } catch {
    // Private browsing, or full. It still works until the page closes.
  }
}
