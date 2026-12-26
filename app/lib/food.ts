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
        const key = `${food.name}|${food.brand}`.toLowerCase()
        if (!seen.has(key)) seen.set(key, food)
      }
    }
  }
  return [...seen.values()]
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

export type Product = Per100 & { name: string; brand: string; barcode: string; image: string; complete: boolean }

/**
 * Looks a barcode up in Open Food Facts, straight from the browser: its rate
 * limit is per IP, so going through our server would share one budget between
 * everyone. The data is ODbL, so the credit in the food dialog has to stay.
 */
export async function lookUp(barcode: string): Promise<Product> {
  const url = `https://world.openfoodfacts.org/api/v3/product/${barcode}?fields=product_name,product_name_en,brands,image_front_small_url,nutriments&app_name=trckr`
  let response: Response
  try {
    response = await fetch(url)
  } catch {
    throw new Error("Can't reach Open Food Facts. Check your connection, or add the food by hand.")
  }
  if (response.status === 429 || response.status === 503) {
    throw new Error('Open Food Facts is busy. Wait a minute, or add the food by hand.')
  }
  const product = (await response.json().catch(() => null))?.product
  if (!product) throw new Error(`Barcode ${barcode} isn't in Open Food Facts. Add the food by hand.`)

  const per100 = (key: string) => {
    const value = Number(product.nutriments?.[`${key}_100g`])
    return Number.isFinite(value) && value >= 0 ? round(value) : null
  }
  const calories = per100('energy-kcal')
  return {
    name: product.product_name_en || product.product_name || '',
    brand: product.brands?.split(',')[0]?.trim() ?? '',
    barcode,
    image: product.image_front_small_url ?? '',
    baseCal: calories ?? 0,
    baseProtein: per100('proteins') ?? 0,
    baseCarbs: per100('carbohydrates') ?? 0,
    baseFat: per100('fat') ?? 0,
    baseSugar: per100('sugars') ?? 0,
    complete: calories !== null,
  }
}
