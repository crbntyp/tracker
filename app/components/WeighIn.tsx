import { useCallback, useEffect, useState } from 'react'
import { addDays, clockTime, dayName, daysBetween, longDate, today } from '../lib/dates.ts'
import type { Entry, EntryChanges } from '../lib/types.ts'
import { changeText, parseWeight, readingSuffix, readingText, storedToKg, UNITS, weightText, type Unit } from '../lib/units.ts'
import Car from './Car.tsx'
import Dial from './Dial.tsx'
import Icon from './Icon.tsx'
import './WeighIn.css'

const FIRST_GUESS_KG = 80

type Props = {
  day: string
  onDay: (day: string) => void
  entries: Entry[]
  unit: Unit
  save: (day: string, changes: EntryChanges) => Promise<boolean>
  notify: (text: string, action?: { label: string; run: () => void }) => void
}

export default function WeighIn({ day, onDay, entries, unit, save, notify }: Props) {
  const weighed = entries.filter((e) => e.weight)
  const logged = weighed.find((e) => e.date === day)?.weight ?? null
  const previous = weighed.findLast((e) => e.date < day) ?? null
  const loggedKg = logged && storedToKg(logged.value, logged.unit)
  const previousKg = previous && storedToKg(previous.weight!.value, previous.weight!.unit)
  const nearestKg = loggedKg ?? previousKg ?? (weighed[0] ? storedToKg(weighed[0].weight!.value, weighed[0].weight!.unit) : FIRST_GUESS_KG)

  // What the dial was moved to, until it is logged. Belongs to one day.
  const [draft, setDraft] = useState<{ day: string; kg: number } | null>(null)
  const kg = draft?.day === day ? draft.kg : nearestKg
  const setKg = useCallback((next: number) => setDraft({ day, kg: next }), [day])

  const [revs, setRevs] = useState(0)
  const reading = readingText(kg, unit)
  const changed = loggedKg !== null && reading !== readingText(loggedKg, unit)
  const isToday = day === today()

  const log = async () => {
    setRevs((n) => n + 1)
    navigator.vibrate?.(12)
    const time = isToday && !logged ? clockTime() : (logged?.time ?? null)
    // Only reset the dial once it is saved, so a failed save keeps the reading.
    if (await save(day, { weight: { value: kg, unit: 'kg', time } })) setDraft(null)
  }

  const clear = async () => {
    const removed = logged
    setDraft(null)
    if (await save(day, { weight: null })) {
      notify('Weigh-in cleared', {
        label: 'Undo',
        run: () => void save(day, { weight: { value: loggedKg!, unit: 'kg', time: removed?.time ?? null } }),
      })
    }
  }

  return (
    <section className="weigh-in" aria-label="Weigh-in">
      <Car day={day} flash={revs} />
      <div className="weigh-in-day">
        <button className="icon-button" onClick={() => onDay(addDays(day, -1))} aria-label="Day before">
          <Icon name="left" />
        </button>
        <h1>
          {dayName(day)} <span>{longDate(day)}</span>
        </h1>
        <button className="icon-button" onClick={() => onDay(addDays(day, 1))} disabled={isToday} aria-label="Day after">
          <Icon name="right" />
        </button>
      </div>

      <Reading kg={kg} unit={unit} onChange={setKg} onSubmit={() => (!logged || changed) && void log()} />
      <Dial kg={kg} unit={unit} onChange={setKg} previousKg={previousKg} revs={revs} />

      <div className="weigh-in-foot">
        <p className="weigh-in-compare">
          {previous ? compare(kg, previousKg!, previous.date, unit) : 'Move the dial to your weight, or tap the number and type it.'}
        </p>
        <div className="weigh-in-actions">
          {logged && !changed ? (
            <>
              <p className="weigh-in-logged">
                <Icon name="check" /> Logged{logged.time ? ` at ${logged.time}` : ''}
              </p>
              <button className="text-button" onClick={clear}>
                Clear
              </button>
            </>
          ) : (
            <>
              <button className="primary-button" onClick={log}>
                {logged ? 'Change to' : 'Log'} <span className="number">{weightText(kg, unit)}</span>
              </button>
              {logged && (
                <button className="text-button" onClick={() => setDraft(null)}>
                  Cancel
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}

function compare(kg: number, previousKg: number, date: string, unit: Unit): string {
  const when = daysBetween(date, today()) === 1 ? 'yesterday' : longDate(date)
  const change = changeText(kg - previousKg, unit)
  if (parseFloat(change) === 0) return `The same as ${when}`
  return `${change} ${kg < previousKg ? 'less' : 'more'} than ${when}`
}

export const Figures = ({ text }: { text: string }) =>
  text.split(/ (st) /).map((part) => (part === 'st' ? <small key={part}>st</small> : part))

/** The big number. It is a text field, so it can simply be typed over. */
function Reading({ kg, unit, onChange, onSubmit }: { kg: number; unit: Unit; onChange: (kg: number) => void; onSubmit: () => void }) {
  const shown = readingText(kg, unit)
  const [typed, setTyped] = useState<string | null>(null)
  useEffect(() => setTyped(null), [shown])

  const commit = () => {
    const parsed = typed === null ? null : parseWeight(typed, unit)
    if (parsed !== null) onChange(parsed)
    setTyped(null)
  }
  const text = typed ?? shown

  return (
    <form
      className={`reading reading--${unit}`}
      onSubmit={(event) => {
        event.preventDefault()
        if (typed === null) onSubmit()
        else commit()
      }}
    >
      {/* Drawn separately, so 'st' can be small in a way a text field can't. */}
      <span className="reading-shown" aria-hidden="true">
        <Figures text={text} />
      </span>
      <input
        className="reading-input"
        value={text}
        inputMode={unit === 'st' ? 'text' : 'decimal'}
        autoComplete="off"
        aria-label={`Weight in ${UNITS[unit].name}`}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setTyped(event.target.value)}
        onBlur={commit}
      />
      <span className="reading-unit" aria-hidden="true">
        {readingSuffix(unit)}
      </span>
    </form>
  )
}
