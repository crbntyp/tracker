import { foodKey } from './measure.ts'
import { MEALS, type Entry, type Food, type Meal, type Meals, type Per100, type Totals } from './types.ts'

const round = (n: number) => Math.round(n * 100) / 100

export const emptyMeals = (): Meals => ({ breakfast: [], lunch: [], dinner: [], snacks: [] })
export const fullMeals = (meals: Entry['meals']): Meals => ({ ...emptyMeals(), ...meals })

export const portion = (p: Per100, grams: number): Totals => ({
  calories: round((p.baseCal * grams) / 100),
  protein: round((p.baseProtein * grams) / 100),
  carbs: round((p.baseCarbs * grams) / 100),
  fat: round((p.baseFat * grams) / 100),
  sugar: round((p.baseSugar * grams) / 100),
})

/** The day's totals, or null if nothing was eaten (as far as we know). */
export function dayTotals(entry: Entry | undefined): Totals | null {
  const foods = Object.values(entry?.meals ?? {}).flat()
  if (!foods.length) return null
  const sum = (key: keyof Totals) => foods.reduce((total, food) => total + (food[key] || 0), 0)
  return { calories: sum('calories'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), sugar: sum('sugar') }
}

/** Every different food logged so far, latest first, with the portion last used. */
export function knownFoods(entries: Entry[]): Food[] {
  const seen = new Map<string, Food>()
  for (const entry of [...entries].reverse()) {
    for (const meal of MEALS) {
      for (const food of [...(entry.meals?.[meal] ?? [])].reverse()) {
        const key = foodKey(food)
        if (!seen.has(key)) seen.set(key, food)
      }
    }
  }
  return [...seen.values()]
}

/** The same, with the ones usually in this meal first. */
export function foodsFor(meal: Meal, entries: Entry[]): Food[] {
  const here = new Set(entries.flatMap((entry) => entry.meals?.[meal] ?? []).map(foodKey))
  const known = knownFoods(entries)
  return [...known.filter((f) => here.has(foodKey(f))), ...known.filter((f) => !here.has(foodKey(f)))]
}

export const addFood = (meals: Meals, meal: Meal, food: Food): Meals => ({ ...meals, [meal]: [...meals[meal], food] })
export const removeFood = (meals: Meals, meal: Meal, index: number): Meals => ({ ...meals, [meal]: meals[meal].filter((_, i) => i !== index) })

/** Puts a changed food back in its place, or at the end of another meal. */
export function replaceFood(meals: Meals, meal: Meal, index: number, food: Food, target: Meal): Meals {
  if (!meals[meal][index]) return meals
  return target === meal ? { ...meals, [meal]: meals[meal].map((f, i) => (i === index ? food : f)) } : addFood(removeFood(meals, meal, index), target, food)
}

export function mealForNow(): Meal {
  const hour = new Date().getHours()
  return hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour >= 17 && hour < 22 ? 'dinner' : 'snacks'
}

/** GTIN check digit. Catches a mistyped barcode before it costs a request. */
export function isBarcode(code: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false
  const digits = [...code].map(Number)
  const check = digits.pop()
  const sum = digits.reverse().reduce((total, d, i) => total + d * (i % 2 ? 1 : 3), 0)
  return (10 - (sum % 10)) % 10 === check
}
