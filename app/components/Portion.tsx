import { useState, type FormEvent, type MouseEvent } from 'react'
import { portion } from '../lib/food.ts'
import { amountText, choices, servingText, unitOf, type Measure } from '../lib/measure.ts'
import { MEAL_NAMES, MEALS, type Food, type Meal, type Per100 } from '../lib/types.ts'
import Segmented from './Segmented.tsx'
import './Portion.css'

export type Kind = 'add' | 'byHand' | 'change'

type Props = {
  food: Food
  measure: Measure
  meal: Meal
  kind: Kind
  onSave: (meal: Meal, food: Food) => void
  onRemove?: () => void
}

const PARTS: { key: keyof Per100; label: string }[] = [
  { key: 'baseCal', label: 'Calories, kcal' },
  { key: 'baseProtein', label: 'Protein, g' },
  { key: 'baseCarbs', label: 'Carbs, g' },
  { key: 'baseFat', label: 'Fat, g' },
  { key: 'baseSugar', label: 'Sugar, g' },
]
const MAX_GRAMS = 5000

const whole = (n: number) => Math.round(n).toLocaleString('en-GB')
const plain = (n: number) => String(Math.round(n * 100) / 100)
const number = (text: string) => Math.min(100_000, Math.max(0, Number(text.replace(',', '.')) || 0))

// Tapping a focused field would drop its selection, and typing 300 over 100
// would make 100300. Keep the whole amount selected instead.
const keepSelected = (event: MouseEvent<HTMLInputElement>) => {
  event.preventDefault()
  event.currentTarget.focus()
  event.currentTarget.select()
}

/** How much of a food, and in which meal. For one being added, one made up by hand, or one already eaten. */
export default function Portion({ food: original, measure, meal: firstMeal, kind, onSave, onRemove }: Props) {
  const [name, setName] = useState(original.name)
  const [amount, setAmount] = useState(() => plain(original.portionSize || measure.serving || 100))
  const [meal, setMeal] = useState(firstMeal)
  const [nutrition, setNutrition] = useState(() => PARTS.map(({ key }) => (kind === 'byHand' && !original[key] ? '' : plain(original[key]))))
  // What the typed nutrition is for. Most people know a meal's calories, while a packet gives them per 100 g.
  const [basis, setBasis] = useState<'portion' | 'hundred'>(kind === 'byHand' && !original.barcode ? 'portion' : 'hundred')

  const grams = number(amount)
  const per100 = Object.fromEntries(
    PARTS.map(({ key }, i) => [key, basis === 'hundred' ? number(nutrition[i]!) : grams ? Math.round((number(nutrition[i]!) / grams) * 10_000) / 100 : 0]),
  ) as Per100
  const totals = portion(per100, grams)
  const ready = name.trim() !== '' && grams > 0 && grams <= MAX_GRAMS

  /** Keeps the food the same when only the way of writing it changes. */
  const changeBasis = (next: typeof basis) => {
    if (next !== basis && grams) setNutrition((all) => all.map((text) => text && plain(number(text) * (next === 'hundred' ? 100 / grams : grams / 100))))
    setBasis(next)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!ready) return
    const { brand, barcode, image } = original
    // A change of amount doesn't change when it was eaten.
    const timestamp = kind === 'change' ? original.timestamp : new Date().toISOString()
    onSave(meal, { ...per100, ...totals, name: name.trim(), brand, barcode, image, portionSize: grams, timestamp })
  }

  const fields = (
    <div className="portion-nutrition">
      <Segmented label="Nutrition for" options={[{ value: 'portion', label: 'In this portion' }, { value: 'hundred', label: `Per 100 ${unitOf(measure)}` }]} value={basis} onChange={changeBasis} />
      <div className="portion-grid">
        {PARTS.map(({ key, label }, i) => (
          <label key={key} className="portion-field">
            {label}
            <input className="field" inputMode="decimal" placeholder="0" value={nutrition[i]} onChange={(event) => setNutrition((all) => all.map((v, n) => (n === i ? event.target.value : v)))} />
          </label>
        ))}
      </div>
    </div>
  )

  return (
    <form onSubmit={submit} className="portion">
      <div className="sheet-body portion-body">
        {kind === 'byHand' && (
          <label className="portion-field">
            Name
            <input className="field" value={name} maxLength={200} autoFocus={!original.name} onChange={(event) => setName(event.target.value)} />
          </label>
        )}
        <div className="portion-much">
          <label className="portion-amount">
            <span className="visually-hidden">Amount in {measure.isLiquid ? 'millilitres' : 'grams'}</span>
            <input data-first inputMode="decimal" placeholder="0" maxLength={7} style={{ width: `${Math.max(1, amount.length) + 0.15}ch` }} value={amount} onFocus={(event) => event.target.select()} onMouseDown={keepSelected} onChange={(event) => setAmount(event.target.value)} />
            <span aria-hidden="true">{unitOf(measure)}</span>
          </label>
          <p className="portion-total">
            <strong>{whole(totals.calories)} kcal</strong>
            {whole(totals.protein)} g protein
          </p>
        </div>
        <div className="portion-choices">
          {choices(measure).map((choice) => (
            <button key={choice.title} type="button" aria-pressed={Math.abs(choice.grams - grams) < 0.05} onClick={() => setAmount(plain(choice.grams))}>
              {choice.title}
            </button>
          ))}
        </div>
        {measure.serving !== undefined && <p className="portion-note">One serving is {servingText(measure)}.</p>}
        {grams > MAX_GRAMS && (
          <p role="alert" className="portion-note portion-note--problem">
            A portion can be up to {amountText(measure, MAX_GRAMS)}.
          </p>
        )}
        <Segmented label="Meal" options={MEALS.map((value) => ({ value, label: MEAL_NAMES[value] }))} value={meal} onChange={setMeal} />
        {kind === 'byHand' ? fields : (
          <details>
            <summary>Nutrition</summary>
            {fields}
          </details>
        )}
        {onRemove && (
          <button type="button" className="quiet-button" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
      <footer className="sheet-foot">
        <button className="primary-button" disabled={!ready}>
          {kind === 'change' ? 'Save' : `Add ${whole(totals.calories)} kcal to ${MEAL_NAMES[meal].toLowerCase()}`}
        </button>
      </footer>
    </form>
  )
}
