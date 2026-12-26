import { useState } from 'react'
import { addMonths, longDate, monthGrid, monthName, monthOf, today } from '../lib/dates.ts'
import { dayTotals } from '../lib/food.ts'
import type { Entry } from '../lib/types.ts'
import { storedToKg, tinyWeight, weightText, type Unit } from '../lib/units.ts'
import Icon from './Icon.tsx'
import './Calendar.css'

type Props = { entries: Entry[]; unit: Unit; day: string; onDay: (day: string) => void }

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function Calendar({ entries, unit, day, onDay }: Props) {
  const [view, setView] = useState({ month: monthOf(day), day })
  // Picking a day elsewhere brings its month into view.
  if (view.day !== day) setView({ month: monthOf(day), day })
  const { month } = view
  const go = (n: number) => setView({ month: addMonths(month, n), day })

  const now = today()
  const byDay = new Map(entries.map((e) => [e.date, e]))
  const weighIns = entries.filter((e) => e.weight && monthOf(e.date) === month).length

  return (
    <section className="calendar" aria-label="Calendar">
      <header className="calendar-head">
        <div>
          <h2>{monthName(month)}</h2>
          <p>{weighIns === 0 ? 'No weigh-ins' : weighIns === 1 ? '1 weigh-in' : `${weighIns} weigh-ins`}</p>
        </div>
        <button className="icon-button" onClick={() => go(-1)} aria-label="Month before">
          <Icon name="left" />
        </button>
        <button className="icon-button" onClick={() => go(1)} disabled={month >= monthOf(now)} aria-label="Month after">
          <Icon name="right" />
        </button>
      </header>
      <div className="calendar-grid">
        {WEEKDAYS.map((name) => (
          <span key={name} className="calendar-weekday" aria-hidden="true">
            {name}
          </span>
        ))}
        {monthGrid(month).map((cell, i) => {
          if (!cell) return <span key={i} />
          const entry = byDay.get(cell)
          const kg = entry?.weight ? storedToKg(entry.weight.value, entry.weight.unit) : null
          const extras = otherThings(entry)
          const summary = [kg !== null && weightText(kg, unit), ...extras].filter(Boolean).join(', ') || 'nothing logged'
          return (
            <button
              key={cell}
              className={`calendar-day${kg !== null ? ' calendar-day--weighed' : ''}${cell === now ? ' calendar-day--today' : ''}`}
              aria-pressed={cell === day}
              aria-label={`${longDate(cell)}: ${summary}`}
              title={extras.length ? extras.join(', ') : undefined}
              disabled={cell > now}
              onClick={() => onDay(cell)}
            >
              <span className="calendar-number">{Number(cell.slice(8))}</span>
              <span className="calendar-weight">{kg !== null && tinyWeight(kg, unit)}</span>
              {extras.length > 0 && <span className="calendar-dot" />}
            </button>
          )
        })}
      </div>
      <p className="calendar-key">
        <span className="calendar-dot" /> Something else logged that day
      </p>
    </section>
  )
}

function otherThings(entry: Entry | undefined): string[] {
  if (!entry) return []
  return [
    entry.steps ? `${entry.steps.toLocaleString('en-GB')} steps` : '',
    entry.gym ? 'gym or long walk' : '',
    entry.supplements ? 'supplements' : '',
    dayTotals(entry) ? 'food' : '',
    entry.diary ? 'diary' : '',
  ].filter(Boolean)
}
