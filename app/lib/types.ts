import type { Unit } from './units.ts'

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'] as const
export type Meal = (typeof MEALS)[number]
export const MEAL_NAMES: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' }

export type Per100 = { baseCal: number; baseProtein: number; baseCarbs: number; baseFat: number; baseSugar: number }
export type Totals = { calories: number; protein: number; carbs: number; fat: number; sugar: number }

/** One eaten food. The field names are the ones already in the database. */
export type Food = Per100 & Totals & {
  name: string
  brand: string
  barcode: string
  image: string
  portionSize: number
  timestamp: string
}

export type Meals = Record<Meal, Food[]>
export type Weight = { value: number; unit?: string; time?: string | null }

export type Entry = {
  date: string
  weight: Weight | null
  meals: Partial<Meals> | null
  diary: string
  gym: boolean
  supplements: string
  steps: number | null
}

export type EntryChanges = Partial<Omit<Entry, 'date'>>
export type User = { name: string | null; email: string; picture: string | null }
export type Settings = { weightUnit: Unit }
export type Bootstrap = { user: User; settings: Settings; entries: Entry[] }
