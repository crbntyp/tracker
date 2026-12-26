import { useMemo, useState } from 'react'
import { addDays, dayName, longDate, shortDate, today } from '../lib/dates.ts'
import { dayTotals } from '../lib/food.ts'
import { weeklyRate, withTrend, type Point, type TrendPoint } from '../lib/trend.ts'
import type { Entry, Totals } from '../lib/types.ts'
import { changeText, fromUnit, readingText, storedToKg, toUnit, weightText, type Unit } from '../lib/units.ts'
import Segmented from './Segmented.tsx'
import TrendChart from './TrendChart.tsx'
import './Trend.css'

const RANGES = [
  { value: '30', label: '1 month', phrase: 'in the last month' },
  { value: '91', label: '3 months', phrase: 'in the last 3 months' },
  { value: '365', label: '1 year', phrase: 'in the last year' },
  { value: 'all', label: 'All', phrase: 'since you started' },
] as const
type Range = (typeof RANGES)[number]['value']

const METRICS = [
  { value: 'weight', label: 'Weight' },
  { value: 'steps', label: 'Steps' },
  { value: 'food', label: 'Food' },
] as const
type Metric = (typeof METRICS)[number]['value']

const NUTRIENTS = [
  { value: 'calories', label: 'Calories' },
  { value: 'protein', label: 'Protein' },
  { value: 'carbs', label: 'Carbs' },
  { value: 'fat', label: 'Fat' },
] as const
type Nutrient = Exclude<keyof Totals, 'sugar'>

type Props = { entries: Entry[]; unit: Unit; day: string; onDay: (day: string) => void }

const whole = (n: number) => Math.round(n).toLocaleString('en-GB')

export default function Trend({ entries, unit, day, onDay }: Props) {
  const [metric, setMetric] = useState<Metric>('weight')
  const [nutrient, setNutrient] = useState<Nutrient>('calories')
  const [range, setRange] = useState<Range>('91')
  const [hovered, setHovered] = useState<TrendPoint | null>(null)

  const all = useMemo(() => withTrend(readings(entries, metric, nutrient, unit)), [entries, metric, nutrient, unit])
  const from = range === 'all' ? (all[0]?.day ?? addDays(today(), -30)) : addDays(today(), -Number(range))
  const shown = all.filter((p) => p.day >= from)
  const phrase = RANGES.find((r) => r.value === range)!.phrase

  const suffix = metric === 'steps' ? ' steps' : nutrient === 'calories' ? ' kcal' : ' g'
  const text = (value: number) => (metric === 'weight' ? weightText(fromUnit(value, unit), unit) : whole(value) + suffix)
  const axisText = (value: number) => (metric === 'weight' ? readingText(fromUnit(value, unit), unit).replace(/\.0$/, '') : whole(value))

  const [headline, detail] =
    metric === 'weight' ? weightSummary(shown, all, unit, phrase) : averageSummary(shown, metric, text, phrase)

  return (
    <section className="trend" aria-label="Trend">
      <header className="trend-head">
        <div>
          <h2>{headline}</h2>
          <p className="trend-detail" aria-live="off">
            {hovered ? `${dayName(hovered.day)}, ${longDate(hovered.day)}: ${text(hovered.value)}, trend ${text(hovered.trend)}` : detail}
          </p>
        </div>
        <Segmented label="Show" options={METRICS} value={metric} onChange={setMetric} />
      </header>

      {metric === 'food' && <Segmented label="Nutrient" options={NUTRIENTS} value={nutrient} onChange={setNutrient} />}

      {shown.length > 0 ? (
        <TrendChart
          points={shown}
          from={from}
          selected={day}
          onSelect={onDay}
          onHover={setHovered}
          axisText={axisText}
          fromZero={metric !== 'weight'}
          label={`${headline}. ${detail}`}
        />
      ) : (
        <p className="trend-empty">{all.length ? `Nothing logged ${phrase}. Try a longer range.` : EMPTY[metric]}</p>
      )}

      <div className="trend-foot">
        <Segmented label="Range" options={RANGES} value={range} onChange={setRange} />
        {shown.length > 1 && <Extremes points={shown} text={text} />}
      </div>
    </section>
  )
}

const EMPTY: Record<Metric, string> = {
  weight: 'Log your first weigh-in above and your trend starts here.',
  steps: "Add a day's steps and they show up here.",
  food: "Add something you ate and the day's total shows up here.",
}

function readings(entries: Entry[], metric: Metric, nutrient: Nutrient, unit: Unit): Point[] {
  return entries.flatMap((entry) => {
    const value =
      metric === 'weight' ? entry.weight && toUnit(storedToKg(entry.weight.value, entry.weight.unit), unit)
      : metric === 'steps' ? entry.steps
      : (dayTotals(entry)?.[nutrient] ?? null)
    return value ? [{ day: entry.date, value }] : []
  })
}

function weightSummary(shown: TrendPoint[], all: TrendPoint[], unit: Unit, phrase: string): [string, string] {
  if (!shown.length) return ['Your weight', '']
  const toKg = (value: number) => fromUnit(value, unit)
  const change = toKg(shown.at(-1)!.trend) - toKg(shown[0]!.trend)
  const size = changeText(change, unit)
  const headline =
    shown.length < 2 ? 'One weigh-in so far' : parseFloat(size) === 0 ? `Steady ${phrase}` : `${change < 0 ? 'Down' : 'Up'} ${size} ${phrase}`

  const rate = weeklyRate(all, today())
  if (rate === null) return [headline, 'Weigh in three times in four weeks to see your weekly pace.']
  const pace = changeText(toKg(rate), unit)
  return [headline, parseFloat(pace) === 0 ? 'Holding steady over the last four weeks.' : `${rate < 0 ? 'Losing' : 'Gaining'} about ${pace} a week right now.`]
}

function averageSummary(shown: Point[], metric: Metric, text: (n: number) => string, phrase: string): [string, string] {
  if (!shown.length) return [metric === 'steps' ? 'Your steps' : 'Your food', '']
  const average = shown.reduce((sum, p) => sum + p.value, 0) / shown.length
  return [`${text(average)} a day`, `Average of ${shown.length} logged ${shown.length === 1 ? 'day' : 'days'} ${phrase}.`]
}

function Extremes({ points, text }: { points: Point[]; text: (n: number) => string }) {
  const low = points.reduce((a, b) => (b.value < a.value ? b : a))
  const high = points.reduce((a, b) => (b.value > a.value ? b : a))
  return (
    <dl className="extremes">
      {([['Lowest', low], ['Highest', high]] as const).map(([name, point]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            <span className="number">{text(point.value)}</span> on {shortDate(point.day)}
          </dd>
        </div>
      ))}
    </dl>
  )
}
