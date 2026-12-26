import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { isBarcode, knownFoods, lookUp, mealForNow, portion } from '../lib/food.ts'
import { MEALS, type Entry, type Food, type Meal, type Per100 } from '../lib/types.ts'
import Icon from './Icon.tsx'
import Scanner from './Scanner.tsx'
import Segmented from './Segmented.tsx'
import './FoodDialog.css'

type Props = {
  entries: Entry[]
  mealNames: Record<Meal, string>
  onAdd: (meal: Meal, food: Food) => void
  onClose: () => void
}

type Draft = Per100 & { name: string; brand: string; barcode: string; image: string; grams: number; byHand: boolean }

const PER_100: { key: keyof Per100; label: string }[] = [
  { key: 'baseCal', label: 'Calories, kcal' },
  { key: 'baseProtein', label: 'Protein, g' },
  { key: 'baseCarbs', label: 'Carbs, g' },
  { key: 'baseFat', label: 'Fat, g' },
  { key: 'baseSugar', label: 'Sugar, g' },
]

const MAX_GRAMS = 5000

const byHand = (name: string, barcode = ''): Draft => ({
  name, barcode, brand: '', image: '', grams: 100, byHand: true, baseCal: 0, baseProtein: 0, baseCarbs: 0, baseFat: 0, baseSugar: 0,
})

// Tapping a focused field would drop its selection, and typing 300 over 100
// would make 100300. Keep the whole amount selected instead.
const keepSelected = (event: MouseEvent<HTMLInputElement>) => {
  event.preventDefault()
  event.currentTarget.focus()
  event.currentTarget.select()
}

/** One box finds a food you've had before, takes a barcode, or starts a new one. */
export default function FoodDialog({ entries, mealNames, onAdd, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [query, setQuery] = useState('')
  const [scanning, setScanning] = useState(false)
  const [message, setMessage] = useState('')
  const [looking, setLooking] = useState(false)
  const known = useMemo(() => knownFoods(entries), [entries])

  useEffect(() => dialog.current?.showModal(), [])

  const text = query.trim()
  const code = text.replace(/\s/g, '')
  const isCode = isBarcode(code)
  const matches = known.filter((f) => `${f.name} ${f.brand}`.toLowerCase().includes(text.toLowerCase())).slice(0, 8)

  const again = (food: Food) => setDraft({ ...food, grams: food.portionSize || 100, byHand: false })

  const find = async (barcode: string) => {
    setScanning(false)
    setMessage('')
    const before = known.find((f) => f.barcode === barcode)
    if (before) return again(before)
    setLooking(true)
    try {
      const product = await lookUp(barcode)
      setDraft({ ...product, grams: 100, byHand: !product.complete })
    } catch (error) {
      setQuery('')
      setMessage((error as Error).message)
    } finally {
      setLooking(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isCode) void find(code)
    else if (text) matches[0] && matches.length === 1 ? again(matches[0]) : setDraft(byHand(text))
  }

  return (
    <dialog ref={dialog} className="food-dialog" aria-label="Add food" onClose={onClose} onClick={(event) => event.target === dialog.current && dialog.current?.close()}>
      <div className="food-dialog-body">
        <header>
          {draft && (
            <button className="icon-button" onClick={() => setDraft(null)} aria-label="Back">
              <Icon name="left" />
            </button>
          )}
          <h2>{draft ? draft.name || 'New food' : 'Add food'}</h2>
          <button className="icon-button" onClick={() => dialog.current?.close()} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>

        {draft ? (
          <Portion draft={draft} mealNames={mealNames} onAdd={onAdd} />
        ) : (
          <>
            <form onSubmit={submit} className="food-search">
              <input className="field" autoFocus placeholder="Food or barcode number" aria-label="Food or barcode number" value={query} onChange={(event) => setQuery(event.target.value)} />
              <button type="button" className="secondary-button" onClick={() => setScanning((s) => !s)}>
                <Icon name={scanning ? 'close' : 'camera'} size={18} /> {scanning ? 'Stop' : 'Scan'}
              </button>
            </form>
            {scanning && <Scanner onCode={find} onProblem={(problem) => { setScanning(false); setMessage(problem) }} />}
            <p className="food-message" role="status">
              {looking ? 'Looking up that barcode' : message}
            </p>
            {isCode ? (
              <button className="primary-button" onClick={() => find(code)} disabled={looking}>Look up barcode</button>
            ) : (
              <ul className="food-matches">
                {matches.map((food) => (
                  <li key={`${food.name}|${food.brand}`}>
                    <button onClick={() => again(food)}>
                      <span>
                        {food.name} {food.brand && <small>{food.brand}</small>}
                      </span>
                      <span className="number">{Math.round(food.baseCal)} kcal</span>
                    </button>
                  </li>
                ))}
                {(text || !known.length) && (
                  <li>
                    <button onClick={() => setDraft(byHand(text))}>
                      <span>{text ? `Add “${text}” by hand` : 'Add a food by hand'}</span>
                      <Icon name="right" size={18} />
                    </button>
                  </li>
                )}
              </ul>
            )}
          </>
        )}
        <p className="food-credit">
          Barcode data from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>. Calories shown are per 100 g.
        </p>
      </div>
    </dialog>
  )
}

function Portion({ draft, mealNames, onAdd }: { draft: Draft; mealNames: Record<Meal, string>; onAdd: Props['onAdd'] }) {
  const [name, setName] = useState(draft.name)
  const [grams, setGrams] = useState(String(draft.grams))
  const [meal, setMeal] = useState<Meal>(mealForNow)
  const [per100, setPer100] = useState(() => PER_100.map(({ key }) => (draft.byHand && !draft[key] ? '' : String(draft[key]))))

  const amount = (value: string) => Math.max(0, Number(value.replace(',', '.')) || 0)
  const base = Object.fromEntries(PER_100.map(({ key }, i) => [key, amount(per100[i]!)])) as Per100
  const totals = portion(base, amount(grams))
  const tooBig = amount(grams) > MAX_GRAMS
  const ready = name.trim() !== '' && amount(grams) > 0 && !tooBig

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!ready) return
    const { brand, barcode, image } = draft
    onAdd(meal, { ...base, ...totals, name: name.trim(), brand, barcode, image, portionSize: amount(grams), timestamp: new Date().toISOString() })
  }

  return (
    <form onSubmit={submit} className="portion">
      {draft.byHand && (
        <label className="portion-field">
          Name
          <input className="field" value={name} maxLength={200} autoFocus={!draft.name} onChange={(event) => setName(event.target.value)} />
        </label>
      )}
      <label className="portion-field">
        Portion in grams
        <input className="field number" inputMode="decimal" value={grams} autoFocus={!!draft.name} onFocus={(event) => event.target.select()} onMouseDown={keepSelected} onChange={(event) => setGrams(event.target.value)} />
      </label>
      {tooBig && <p role="alert" className="portion-problem">A portion can be up to {MAX_GRAMS.toLocaleString('en-GB')} g.</p>}
      <Segmented label="Meal" options={MEALS.map((value) => ({ value, label: mealNames[value] }))} value={meal} onChange={setMeal} />
      <details open={draft.byHand}>
        <summary>Nutrition per 100 g</summary>
        <div className="portion-grid">
          {PER_100.map(({ key, label }, i) => (
            <label key={key} className="portion-field">
              {label}
              <input className="field number" inputMode="decimal" placeholder="0" value={per100[i]} onChange={(event) => setPer100((all) => all.map((v, n) => (n === i ? event.target.value : v)))} />
            </label>
          ))}
        </div>
      </details>
      <button className="primary-button" disabled={!ready}>
        Add <span className="number">{Math.round(totals.calories)} kcal</span> to {mealNames[meal].toLowerCase()}
      </button>
    </form>
  )
}
