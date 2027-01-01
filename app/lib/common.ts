import foods from './common-foods.json' with { type: 'json' }
import type { Measure } from './measure.ts'
import type { Per100 } from './types.ts'

/**
 * Plain foods nobody would scan: a banana, two eggs, a pint. common-foods.json
 * is a copy of the iPhone app's, written by data/common-foods.py in
 * crbntyp/trckr-ios, which says where the numbers come from. Change it there.
 */
export type CommonFood = { name: string; serving: string; grams: number; per100: number[]; isLiquid?: boolean; also?: string }

export const COMMON = foods as CommonFood[]
const byName = new Map(COMMON.map((item) => [item.name.toLowerCase(), item]))

export const measureOfCommon = (item: CommonFood): Measure => ({ serving: item.grams, words: `1 ${item.serving}`, ...(item.isLiquid && { isLiquid: true }) })
export const commonMeasure = (name: string, brand: string) => {
  const item = brand ? undefined : byName.get(name.toLowerCase())
  return item && measureOfCommon(item)
}
export const per100Of = ({ per100: [baseCal, baseProtein, baseCarbs, baseFat, baseSugar] }: CommonFood) => ({ baseCal, baseProtein, baseCarbs, baseFat, baseSugar }) as Per100

export const words = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** Loose matching: every word typed has to start some word of the name. */
export function matches(typed: string, name: string): boolean {
  const inName = words(name)
  return words(typed).every((part) => inName.some((word) => word.startsWith(part)))
}

/** Names that start with what was typed come first. */
export function findCommon(text: string): CommonFood[] {
  const start = words(text)[0] ?? ''
  const leads = (item: CommonFood) => words(item.name)[0]?.startsWith(start) ?? false
  const found = COMMON.filter((item) => matches(text, `${item.name} ${item.also ?? ''}`))
  return [...found.filter(leads), ...found.filter((item) => !leads(item))]
}
