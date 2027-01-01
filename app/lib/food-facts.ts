import { matches, words } from './common.ts'
import { foodKey, measureFromLabel, type Measure } from './measure.ts'
import type { Per100 } from './types.ts'

/** A food from a packet: per 100 g, how it is served, and whether its calories are known. */
export type Product = Per100 & { name: string; brand: string; barcode: string; image: string; measure: Measure; complete: boolean; scans: number }
type Raw = Record<string, unknown>

/*
 * Open Food Facts, straight from the browser: its rate limit is per IP, so going
 * through our server would share one budget between everyone. The data is ODbL,
 * so the credit in the food dialog has to stay.
 */
const FIELDS = 'code,product_name,product_name_en,brands,image_front_small_url,nutriments,serving_size,serving_quantity,serving_quantity_unit,product_quantity_unit'

export async function lookUp(barcode: string): Promise<Product> {
  const answer = await get(`https://world.openfoodfacts.org/api/v3/product/${barcode}?fields=${FIELDS}&app_name=trckr`)
  const product = (answer as { product?: Raw } | null)?.product
  if (!product) throw new Error(`Barcode ${barcode} isn't in Open Food Facts. Add the food by hand.`)
  return read(product, barcode)
}

/** By name: what's sold here first, and anywhere if that finds nothing. */
export async function search(text: string, signal: AbortSignal): Promise<Product[]> {
  const typed = words(text)
  if (!typed.length) return []
  for (const filter of [' countries:"en:united-kingdom"', '']) {
    // The last word may be half typed.
    const query = new URLSearchParams({ q: `${typed.join(' ')}*${filter}`, page_size: '50', langs: 'en', fields: `${FIELDS},unique_scans_n` })
    const found = ranked(await get(`https://search.openfoodfacts.org/search?${query}`, signal), text)
    if (found.length) return found
  }
  return []
}

async function get(url: string, signal?: AbortSignal): Promise<unknown> {
  const limit = AbortSignal.timeout(12_000)
  let response: Response
  try {
    response = await fetch(url, { signal: signal ? AbortSignal.any([signal, limit]) : limit })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error("Can't reach Open Food Facts. Check your connection, or add the food by hand.")
  }
  if (response.status === 429 || response.status >= 500) throw new Error('Open Food Facts is busy. Wait a minute, or add the food by hand.')
  return response.json().catch(() => null)
}

/** The well known ones first, without repeats or ones that can't be right. */
export function ranked(answer: unknown, text: string): Product[] {
  const hits = (answer as { hits?: Raw[] } | null)?.hits
  if (!Array.isArray(hits)) return []
  const found = hits.map((hit) => read(hit, typeof hit.code === 'string' ? hit.code : '')).filter((p) => p.complete && isLikely(p)).sort((a, b) => b.scans - a.scans)
  const fits = (p: Product) => matches(text, `${p.name} ${p.brand}`)
  const seen = new Set<string>()
  return [...found.filter(fits), ...found.filter((p) => !fits(p))].filter((p) => !seen.has(foodKey(p)) && seen.add(foodKey(p))).slice(0, 20)
}

/** People do type kilojoules in the calories box, which comes out four times too high. */
function isLikely(food: Per100): boolean {
  const parts = food.baseProtein * 4 + food.baseCarbs * 4 + food.baseFat * 9
  return food.baseCal <= 900 && (parts === 0 || food.baseCal <= parts * 2.5 + 250)
}

function number(raw: unknown): number | null {
  const value = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : null
}

function read(product: Raw, barcode: string): Product {
  const text = (key: string) => (typeof product[key] === 'string' ? (product[key] as string).trim() : '')
  const per100 = (key: string) => number((product.nutriments as Raw | undefined)?.[`${key}_100g`])
  const name = text('product_name_en') || text('product_name')
  const calories = per100('energy-kcal')
  return {
    name: (name.charAt(0).toUpperCase() + name.slice(1)).slice(0, 200),
    brand: brand(product.brands),
    barcode,
    image: text('image_front_small_url'),
    baseCal: calories ?? 0,
    baseProtein: per100('proteins') ?? 0,
    baseCarbs: per100('carbohydrates') ?? 0,
    baseFat: per100('fat') ?? 0,
    baseSugar: per100('sugars') ?? 0,
    measure: measureFromLabel(text('serving_size'), number(product.serving_quantity), text('serving_quantity_unit') || text('product_quantity_unit')),
    complete: calories !== null && name !== '',
    scans: number(product.unique_scans_n) ?? 0,
  }
}

/** "Acme, Other" from a lookup, or ["xx:sainsbury-s"] from a search. */
function brand(raw: unknown): string {
  const first = Array.isArray(raw) ? String(raw[0] ?? '') : typeof raw === 'string' ? raw.split(',')[0]! : ''
  const name = first.replace(/^[a-z]{2}:/, '').trim().slice(0, 200)
  if (!Array.isArray(raw) || name !== name.toLowerCase()) return name
  return name.replace(/^m-s\b/, 'M&S').replace(/-s\b/, "'s").replaceAll('-', ' ').split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}
