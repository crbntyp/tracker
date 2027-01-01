import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { findCommon, matches, measureOfCommon, per100Of } from '../lib/common.ts'
import { lookUp, search, type Product } from '../lib/food-facts.ts'
import { foodsFor, isBarcode, portion } from '../lib/food.ts'
import { amountText, foodKey, measureOf, rememberMeasure, servingText, unitOf, type Measure } from '../lib/measure.ts'
import { MEAL_NAMES, type Entry, type Food, type Meal, type Per100 } from '../lib/types.ts'
import Icon from './Icon.tsx'
import Portion, { type Kind } from './Portion.tsx'
import Scanner from './Scanner.tsx'
import Sheet from './Sheet.tsx'
import './FoodDialog.css'

type Props = {
  meal: Meal
  entries: Entry[]
  onAdd: (meal: Meal, food: Food) => Promise<boolean>
  onClose: () => void
}

/** A food on offer. Without an amount there is no usual one, so it has to be asked for. */
type Offer = { food: Food; measure: Measure; amount?: number }
type Draft = { food: Food; measure: Measure; kind: Kind }

const SHORTEST_SEARCH = 3
const NOTHING: Per100 = { baseCal: 0, baseProtein: 0, baseCarbs: 0, baseFat: 0, baseSugar: 0 }

const makeFood = (per100: Per100, name: string, more: Partial<Pick<Food, 'brand' | 'barcode' | 'image'>> = {}): Food => ({
  ...per100, ...portion(per100, 0), name, brand: '', barcode: '', image: '', ...more, portionSize: 0, timestamp: '',
})
const fromPacket = ({ name, brand, barcode, image, baseCal, baseProtein, baseCarbs, baseFat, baseSugar }: Product) =>
  makeFood({ baseCal, baseProtein, baseCarbs, baseFat, baseSugar }, name, { brand, barcode, image })
const served = (food: Food, grams: number): Food => ({ ...food, ...portion(food, grams), portionSize: grams, timestamp: new Date().toISOString() })

/**
 * Adds to one meal, and stays open until the whole meal is in. One box finds
 * foods you've had, plain foods and packets; the camera reads a barcode.
 */
export default function FoodDialog({ meal, entries, onAdd, onClose }: Props) {
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [scanning, setScanning] = useState(false)
  const [message, setMessage] = useState('')
  const [looking, setLooking] = useState(false)
  const [packets, setPackets] = useState<Product[]>([])
  // What has gone in since the dialog opened.
  const [added, setAdded] = useState<{ key: string; calories: number }[]>([])
  const known = useMemo(() => foodsFor(meal, entries), [meal, entries])

  const text = query.trim()
  const code = text.replace(/\s/g, '')
  const isCode = isBarcode(code)

  const mine = known.filter((f) => matches(text, `${f.name} ${f.brand}`)).slice(0, text ? 6 : 15).map((food): Offer => ({ food, measure: measureOf(food), amount: food.portionSize || undefined }))
  const had = new Set(mine.map(({ food }) => foodKey(food)))
  const isNew = ({ food }: Offer) => !had.has(foodKey(food))
  const common = (text ? findCommon(text) : []).map((item): Offer => ({ food: makeFood(per100Of(item), item.name), measure: measureOfCommon(item), amount: item.grams })).filter(isNew).slice(0, 8)
  const others = packets.map((p): Offer => ({ food: fromPacket(p), measure: p.measure, amount: p.measure.serving })).filter(isNew)

  // Waits for a pause in the typing: the search is free, and shared.
  useEffect(() => {
    setPackets([])
    setMessage('')
    setLooking(false)
    if (isCode || text.length < SHORTEST_SEARCH || !/\p{L}/u.test(text)) return
    const stop = new AbortController()
    setLooking(true)
    const timer = setTimeout(async () => {
      try {
        const found = await search(text, stop.signal)
        if (stop.signal.aborted) return
        setPackets(found)
        if (!found.length) setMessage(`No packets called “${text}”.`)
      } catch (error) {
        if (stop.signal.aborted) return
        setMessage((error as Error).message)
      }
      setLooking(false)
    }, 450)
    return () => {
      clearTimeout(timer)
      stop.abort()
    }
  }, [text, isCode])

  const open = ({ food, measure, amount }: Offer) => setDraft({ food: amount ? served(food, amount) : food, measure, kind: 'add' })
  const openByHand = () => setDraft({ food: makeFood(NOTHING, text), measure: {}, kind: 'byHand' })

  const put = async (food: Food, target: Meal, measure: Measure) => {
    const entry = { key: foodKey(food), calories: food.calories }
    rememberMeasure(food, measure)
    setAdded((all) => [...all, entry])
    if (await onAdd(target, food)) return
    setAdded((all) => all.filter((one) => one !== entry))
    setMessage(`${food.name} didn't save. Check your connection and add it again.`)
  }

  const find = async (barcode: string) => {
    setScanning(false)
    setMessage('')
    const before = known.find((f) => f.barcode === barcode)
    if (before) return open({ food: before, measure: measureOf(before), amount: before.portionSize || undefined })
    setLooking(true)
    try {
      const product = await lookUp(barcode)
      setDraft({ food: fromPacket(product), measure: product.measure, kind: product.complete ? 'add' : 'byHand' })
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setLooking(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isCode) return void find(code)
    const first = mine[0] ?? common[0] ?? others[0]
    if (text) first ? open(first) : openByHand()
  }

  const group = (title: string, offers: Offer[]): ReactNode =>
    offers.length > 0 && (
      <section className="offers">
        <h3>{title}</h3>
        <ul>
          {offers.map((offer) => (
            <OfferRow key={foodKey(offer.food)} {...offer} count={added.filter((one) => one.key === foodKey(offer.food)).length} onOpen={() => open(offer)} onAdd={(amount) => void put(served(offer.food, amount), meal, offer.measure)} />
          ))}
        </ul>
      </section>
    )

  return (
    <Sheet title={draft ? draft.food.name || 'New food' : `Add to ${MEAL_NAMES[meal].toLowerCase()}`} onClose={onClose} onBack={draft ? () => setDraft(null) : undefined}>
      {draft ? (
        <Portion
          food={draft.food}
          measure={draft.measure}
          meal={meal}
          kind={draft.kind}
          onSave={(target, food) => {
            setDraft(null)
            setQuery('')
            void put(food, target, draft.measure)
          }}
        />
      ) : (
        <>
          <div className="sheet-body">
            <form onSubmit={submit} className="food-search">
              <input data-first className="field" type="search" enterKeyHint="search" autoComplete="off" spellCheck={false} placeholder="Food or barcode number" aria-label="Food or barcode number" value={query} onChange={(event) => setQuery(event.target.value)} />
              <button type="button" className="secondary-button" onClick={() => { setMessage(''); setScanning((s) => !s) }}>
                <Icon name={scanning ? 'close' : 'camera'} size={18} /> {scanning ? 'Stop' : 'Scan'}
              </button>
            </form>
            {scanning && <Scanner onCode={find} onProblem={(problem) => { setScanning(false); setMessage(problem) }} />}
            {isCode ? (
              <button className="primary-button" onClick={() => find(code)} disabled={looking}>Look up barcode</button>
            ) : (
              <>
                {!text && !mine.length && <p className="food-message">Search for a food, or scan its packet. What you add shows up here next time, ready to add again with one tap.</p>}
                {group("You've had", mine)}
                {group('Everyday foods', common)}
                {group('Packets', others)}
              </>
            )}
            <p className="food-message" role="status">
              {looking ? 'Looking in Open Food Facts' : message}
            </p>
            {!isCode && (
              <button className="by-hand" onClick={openByHand}>
                {text ? `Add “${text}” by hand` : 'Add a food by hand'}
                <Icon name="right" size={16} />
              </button>
            )}
            <p className="food-credit">
              Packets are from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, which gets what you type. Everyday foods are from{' '}
              <a href="https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid" target="_blank" rel="noopener">McCance and Widdowson’s dataset</a>, under the Open Government Licence v3.0. Their serving sizes are typical ones.
            </p>
          </div>
          {added.length > 0 && (
            <footer className="sheet-foot">
              <p role="status">
                <strong>{added.length} added</strong>
                {Math.round(added.reduce((sum, one) => sum + one.calories, 0)).toLocaleString('en-GB')} kcal
              </p>
              <button className="primary-button" onClick={onClose}>Done</button>
            </footer>
          )}
        </>
      )}
    </Sheet>
  )
}

/** The name opens the amounts. The plus adds the usual one straight away. */
function OfferRow({ food, measure, amount, count, onOpen, onAdd }: Offer & { count: number; onOpen: () => void; onAdd: (amount: number) => void }) {
  const portionText = !amount ? `per 100 ${unitOf(measure)}` : amount === measure.serving ? servingText(measure) : amountText(measure, amount)
  const calories = `${Math.round((food.baseCal * (amount ?? 100)) / 100).toLocaleString('en-GB')} kcal`
  return (
    <li className="offer">
      <button className="offer-open" onClick={onOpen}>
        {food.name}
        <small>{[food.brand, portionText, calories].filter(Boolean).join(', ')}</small>
      </button>
      {amount ? (
        <button className={`add-button${count ? ' add-button--done' : ''}`} onClick={() => onAdd(amount)} aria-label={`Add ${food.name}, ${amountText(measure, amount)}${count ? `. Added ${count}` : ''}`}>
          {count > 1 ? `×${count}` : <Icon name={count ? 'check' : 'plus'} />}
        </button>
      ) : (
        <span className="offer-more"><Icon name="right" size={16} /></span>
      )}
    </li>
  )
}
