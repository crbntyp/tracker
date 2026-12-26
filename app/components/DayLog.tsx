import { useState } from 'react'
import { today, weekday } from '../lib/dates.ts'
import { dayTotals, fullMeals } from '../lib/food.ts'
import { useAutosave } from '../lib/hooks.ts'
import { MEALS, type Entry, type EntryChanges, type Food, type Meal } from '../lib/types.ts'
import FoodDialog from './FoodDialog.tsx'
import Icon from './Icon.tsx'
import './DayLog.css'

type Props = {
  day: string
  entries: Entry[]
  save: (day: string, changes: EntryChanges) => Promise<boolean>
  notify: (text: string, action?: { label: string; run: () => void }) => void
}

const MEAL_NAMES: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' }

/** Everything but the weight. All of it optional, and all of it saves itself. */
export default function DayLog({ day, entries, save, notify }: Props) {
  const entry = entries.find((e) => e.date === day)
  const lastSupplements = entries.findLast((e) => e.date < day && e.supplements)?.supplements

  return (
    <section className="day-log" aria-label="Rest of the day">
      <h2>{day === today() ? 'The rest of today' : `The rest of ${weekday(day)}`}</h2>
      {/* Keyed by day: each field starts fresh, and saves itself as it leaves. */}
      <Steps key={`steps-${day}`} saved={entry?.steps ?? null} onSave={(steps) => save(day, { steps })} notify={notify} />

      <label className="day-row">
        <span>Gym, or a walk over 3 km</span>
        <input type="checkbox" role="switch" className="switch" checked={entry?.gym ?? false} onChange={(event) => save(day, { gym: event.target.checked })} />
      </label>

      <Supplements key={`supplements-${day}`} saved={entry?.supplements ?? ''} last={lastSupplements} onSave={(supplements) => save(day, { supplements })} />
      <FoodList day={day} entry={entry} entries={entries} save={save} notify={notify} />
      <Diary key={`diary-${day}`} saved={entry?.diary ?? ''} onSave={(diary) => save(day, { diary })} />
    </section>
  )
}

function Steps({ saved, onSave, notify }: { saved: number | null; onSave: (steps: number | null) => void; notify: Props['notify'] }) {
  const draft = useAutosave(saved?.toString() ?? '', (text) => {
    const steps = text === '' ? null : Number(text)
    if (steps !== null && steps > 200_000) notify('Steps can be up to 200,000. That one was not saved.')
    else onSave(steps)
  })
  return (
    <label className="day-row">
      <span>Steps</span>
      <input
        className="field field--short number"
        inputMode="numeric"
        placeholder="0"
        value={draft.text}
        onChange={(event) => draft.change(event.target.value.replace(/\D/g, ''))}
        onBlur={draft.flush}
      />
    </label>
  )
}

function Supplements({ saved, last, onSave }: { saved: string; last?: string; onSave: (text: string) => void }) {
  const draft = useAutosave(saved, onSave)
  return (
    <div className="day-block">
      <label htmlFor="supplements">Supplements</label>
      <input id="supplements" className="field" maxLength={1000} placeholder="Vitamin D, creatine" value={draft.text} onChange={(event) => draft.change(event.target.value)} onBlur={draft.flush} />
      {last && !draft.text && (
        <button className="quiet-button" onClick={() => draft.change(last)}>
          Same as last time: {last}
        </button>
      )}
    </div>
  )
}

function Diary({ saved, onSave }: { saved: string; onSave: (text: string) => void }) {
  const draft = useAutosave(saved, onSave)
  return (
    <div className="day-block">
      <label htmlFor="diary">Diary</label>
      <textarea id="diary" className="field" rows={3} maxLength={20000} placeholder="Anything worth remembering" value={draft.text} onChange={(event) => draft.change(event.target.value)} onBlur={draft.flush} />
    </div>
  )
}

function FoodList({ day, entry, entries, save, notify }: Props & { entry?: Entry }) {
  const [adding, setAdding] = useState(false)
  const totals = dayTotals(entry)
  const meals = fullMeals(entry?.meals ?? null)

  const add = async (meal: Meal, food: Food) => {
    setAdding(false)
    await save(day, { meals: { ...meals, [meal]: [...meals[meal], food] } })
  }
  const remove = async (meal: Meal, index: number) => {
    const name = meals[meal][index]!.name
    if (await save(day, { meals: { ...meals, [meal]: meals[meal].filter((_, i) => i !== index) } })) {
      notify(`${name} removed`, { label: 'Undo', run: () => void save(day, { meals }) })
    }
  }

  return (
    <div className="day-block">
      <div className="food-head">
        <h3>Food</h3>
        <button className="secondary-button" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} /> Add food
        </button>
      </div>
      {totals && (
        <>
          <p className="food-totals">
            <strong className="number">{Math.round(totals.calories).toLocaleString('en-GB')} kcal</strong>
            <span className="number">{Math.round(totals.protein)} g</span> protein, <span className="number">{Math.round(totals.carbs)} g</span> carbs,{' '}
            <span className="number">{Math.round(totals.fat)} g</span> fat
          </p>
          {MEALS.filter((meal) => meals[meal].length).map((meal) => (
            <div key={meal} className="food-meal">
              <h4>{MEAL_NAMES[meal]}</h4>
              <ul>
                {meals[meal].map((food, index) => (
                  <li key={`${food.timestamp}-${index}`}>
                    <span className="food-name">
                      {food.name} {food.portionSize > 0 && <small className="number">{Math.round(food.portionSize)} g</small>}
                    </span>
                    <span className="number">{Math.round(food.calories)}</span>
                    <button className="icon-button icon-button--small" onClick={() => remove(meal, index)} aria-label={`Remove ${food.name}`}>
                      <Icon name="close" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
      {adding && <FoodDialog entries={entries} mealNames={MEAL_NAMES} onAdd={add} onClose={() => setAdding(false)} />}
    </div>
  )
}
