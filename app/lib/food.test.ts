import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COMMON, findCommon, measureOfCommon } from './common.ts'
import { ranked } from './food-facts.ts'
import { addFood, emptyMeals, foodsFor, portion, removeFood, replaceFood } from './food.ts'
import { choices, measureFromLabel, measureOf, plural, rememberMeasure, servingText } from './measure.ts'
import type { Entry, Food } from './types.ts'

const titles = (m: Parameters<typeof choices>[0]) => choices(m).map((c) => c.title)
const food = (name: string, baseCal: number, grams: number, brand = ''): Food => {
  const per = { baseCal, baseProtein: 0, baseCarbs: 0, baseFat: 0, baseSugar: 0 }
  return { ...per, ...portion(per, grams), name, brand, barcode: '', image: '', portionSize: grams, timestamp: '' }
}
const entry = (date: string, meals: Entry['meals']): Entry => ({ date, meals, weight: null, diary: '', gym: false, supplements: '', steps: null })

test('packets are measured in their own words', () => {
  const weetabix = measureFromLabel('2 biscuits (38 g)', 38, 'g')
  assert.equal(servingText(weetabix), '2 biscuits, 38 g')
  assert.deepEqual(titles(weetabix), ['Half', '1 serving', '2 servings', '3 servings'])
  const cola = measureFromLabel('1 can (330 ml)', 330, 'ml')
  assert.equal(servingText(cola), '1 can, 330 ml')
  assert.deepEqual(titles(cola), ['Half', '1 can', '2 cans', '3 cans'])
  assert.equal(measureFromLabel('37.5 gram', 37.5, 'g').words, undefined)
  assert.deepEqual(choices(measureFromLabel('0.5 Can (207.5 g)', 207.5, 'g')).map((c) => c.grams), [103.75, 207.5, 415, 622.5])
})

test('no serving falls back to plain weights', () => {
  assert.deepEqual(titles(measureFromLabel('', null, '')), ['50 g', '100 g', '150 g', '200 g'])
  assert.equal(measureFromLabel('x', 0, 'g').serving, undefined)
  assert.equal(measureFromLabel('x', 90_000, 'g').serving, undefined)
  assert.equal(titles(measureFromLabel('', null, 'ml'))[0], '150 ml')
})

test('plurals', () => {
  assert.deepEqual(['slice', 'glass', 'potato', 'sandwich', 'tbsp', 'oats', 'burrito'].map(plural), ['slices', 'glasses', 'potatoes', 'sandwiches', 'tbsp', 'oats', 'burritos'])
})

test('the everyday foods are sound', () => {
  assert.ok(COMMON.length > 150)
  for (const item of COMMON) {
    assert.ok(item.per100.length === 5 && item.grams > 0 && item.per100[0]! <= 900, item.name)
    assert.equal(titles(measureOfCommon(item))[1], `1 ${item.serving}`, item.name)
  }
})

test('everyday foods are found the way people type', () => {
  const first = (text: string) => findCommon(text)[0]?.name
  assert.equal(first('ban'), 'Banana')
  assert.equal(first('hummus'), 'Houmous')
  assert.equal(first('toast brown'), 'Wholemeal toast')
  assert.equal(first('shepherds'), "Shepherd's pie")
  assert.equal(first('zzz'), undefined)
})

const hit = (name: string, kcal: unknown, more: object = {}) => ({
  code: '1', product_name: name, brands: ['xx:acme'], nutriments: { 'energy-kcal_100g': kcal, proteins_100g: 5, carbohydrates_100g: 15, fat_100g: 0.5 }, ...more,
})

test('the usual packet comes first', () => {
  const hits = [hit('Baked beans', 81), hit('Baked beans light', 70, { unique_scans_n: 40 }), hit('Spaghetti hoops', 60, { unique_scans_n: 900 }), hit('Baked beans', 82)]
  assert.deepEqual(ranked({ hits }, 'baked bea').map((p) => p.name), ['Baked beans light', 'Baked beans', 'Spaghetti hoops'])
})

test('packets that cannot be right are left out', () => {
  // 738 "calories" of beans is kilojoules in the wrong box.
  assert.deepEqual(ranked({ hits: [hit('Beans', 738), hit('Beans', 4000), { code: '1', product_name: 'Beans' }] }, 'beans'), [])
  for (const bad of [null, 'oops', {}, { hits: 1 }]) assert.deepEqual(ranked(bad, 'x'), [])
})

test('brands read as names', () => {
  const brands = [['xx:sainsbury-s'], ['xx:m-s-food'], ['xx:Tesco finest', 'xx:Tesco'], ['xx:farm-shop']].map((b) => ranked({ hits: [hit('Milk', 50, { brands: b })] }, 'milk')[0]!.brand)
  assert.deepEqual(brands, ["Sainsbury's", 'M&S Food', 'Tesco finest', 'Farm Shop'])
})

test('foods are added, changed, moved and removed', () => {
  let meals = addFood(addFood(emptyMeals(), 'breakfast', food('Oats', 380, 40)), 'breakfast', food('Jam', 260, 15))
  meals = replaceFood(meals, 'breakfast', 1, food('Jam', 260, 30), 'breakfast')
  assert.deepEqual(meals.breakfast.map((f) => f.portionSize), [40, 30])
  meals = replaceFood(meals, 'breakfast', 0, food('Oats', 380, 50), 'snacks')
  assert.deepEqual([meals.breakfast.map((f) => f.name), meals.snacks.map((f) => f.portionSize)], [['Jam'], [50]])
  assert.equal(replaceFood(meals, 'lunch', 3, food('Oats', 380, 50), 'snacks'), meals)
  assert.deepEqual(removeFood(removeFood(meals, 'snacks', 7), 'snacks', 0).snacks, [])
})

test("this meal's foods come first", () => {
  const entries = [entry('2026-12-31', { breakfast: [food('Oats', 380, 40)] }), entry('2027-01-01', { lunch: [food('Jam', 260, 15)] })]
  assert.deepEqual(foodsFor('breakfast', entries).map((f) => f.name), ['Oats', 'Jam'])
  assert.deepEqual(foodsFor('lunch', entries).map((f) => f.name), ['Jam', 'Oats'])
})

test('how a food is measured is remembered, even without storage', () => {
  const cola = food('Cola', 42, 330, 'Acme')
  assert.deepEqual(measureOf(cola), {})
  rememberMeasure(cola, { serving: 330, words: '1 can', isLiquid: true })
  assert.equal(measureOf({ name: 'COLA', brand: 'acme' }).words, '1 can')
  assert.equal(measureOf({ name: 'Banana', brand: '' }).words, '1 banana')
  assert.deepEqual(measureOf({ name: 'Banana', brand: 'Acme' }), {})
})
