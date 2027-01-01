import { useState } from 'react'
import { today } from '../lib/dates.ts'
import { addFood, dayTotals, fullMeals, mealForNow, removeFood, replaceFood } from '../lib/food.ts'
import { amountText, measureOf } from '../lib/measure.ts'
import { MEAL_NAMES, MEALS, type Entry, type EntryChanges, type Meal, type Meals } from '../lib/types.ts'
import FoodDialog from './FoodDialog.tsx'
import Icon from './Icon.tsx'
import Portion from './Portion.tsx'
import Sheet from './Sheet.tsx'
import './Food.css'

type Props = {
  day: string
  entries: Entry[]
  save: (day: string, changes: EntryChanges) => Promise<boolean>
  notify: (text: string, action?: { label: string; run: () => void }) => void
}

const whole = (n: number) => Math.round(n).toLocaleString('en-GB')

/** The day's food, meal by meal. */
export default function Food({ day, entries, save, notify }: Props) {
  const [adding, setAdding] = useState<Meal | null>(null)
  const [editing, setEditing] = useState<{ meal: Meal; index: number } | null>(null)
  const entry = entries.find((e) => e.date === day)
  const totals = dayTotals(entry)
  const meals = fullMeals(entry?.meals ?? null)
  const eaten = editing && meals[editing.meal][editing.index]
  const put = (next: Meals) => save(day, { meals: next })

  const remove = async (meal: Meal, index: number) => {
    setEditing(null)
    const name = meals[meal][index]!.name
    if (await put(removeFood(meals, meal, index))) notify(`${name} removed`, { label: 'Undo', run: () => void put(meals) })
  }

  return (
    <section className="food" aria-label="Food">
      <header className="food-head">
        <h2>Food</h2>
        {totals && <p className="food-total">{whole(totals.calories)} kcal</p>}
        <p className="food-parts">{totals ? `${whole(totals.protein)} g protein, ${whole(totals.carbs)} g carbs, ${whole(totals.fat)} g fat` : 'Nothing eaten yet'}</p>
      </header>
      {MEALS.map((meal) => (
        <div key={meal} className="food-meal">
          <div className="food-meal-head">
            <h3>{MEAL_NAMES[meal]}</h3>
            {meals[meal].length > 0 && <span>{whole(meals[meal].reduce((sum, f) => sum + f.calories, 0))} kcal</span>}
            {/* The one meal it is time for gets the yellow. */}
            <button className={`add-button${day === today() && meal === mealForNow() ? ' add-button--now' : ''}`} onClick={() => setAdding(meal)} aria-label={`Add to ${MEAL_NAMES[meal].toLowerCase()}`}>
              <Icon name="plus" />
            </button>
          </div>
          {meals[meal].length > 0 && (
            <ul>
              {meals[meal].map((food, index) => (
                <li key={`${food.timestamp}-${index}`}>
                  <button className="food-row" onClick={() => setEditing({ meal, index })} title="Change or remove it">
                    <span className="food-name">
                      {food.name}
                      {food.portionSize > 0 && <small>{amountText(measureOf(food), food.portionSize)}</small>}
                    </span>
                    <strong>{whole(food.calories)}</strong>
                    <Icon name="right" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}

      {adding && <FoodDialog meal={adding} entries={entries} onAdd={(meal, food) => put(addFood(meals, meal, food))} onClose={() => setAdding(null)} />}
      {editing && eaten && (
        <Sheet title={eaten.name} onClose={() => setEditing(null)}>
          <Portion
            food={eaten}
            measure={measureOf(eaten)}
            meal={editing.meal}
            kind="change"
            onSave={(target, food) => {
              setEditing(null)
              void put(replaceFood(meals, editing.meal, editing.index, food, target))
            }}
            onRemove={() => void remove(editing.meal, editing.index)}
          />
        </Sheet>
      )}
    </section>
  )
}
