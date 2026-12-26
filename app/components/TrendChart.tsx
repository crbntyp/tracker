import { useMemo, useState, type PointerEvent } from 'react'
import { addDays, daysBetween, fromDay, shortDate, toDay, today } from '../lib/dates.ts'
import { useWidth } from '../lib/hooks.ts'
import { segments, type TrendPoint } from '../lib/trend.ts'
import './TrendChart.css'

type Props = {
  /** Readings inside the range, in the numbers that are shown. */
  points: TrendPoint[]
  from: string
  selected: string
  onSelect: (day: string) => void
  onHover: (point: TrendPoint | null) => void
  axisText: (value: number) => string
  /** Steps and food start at zero. Weight would be a flat line if it did. */
  fromZero: boolean
  label: string
}

const TOP = 14
const BOTTOM = 26

export default function TrendChart({ points, from, selected, onSelect, onHover, axisText, fromZero, label }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hovered, setHovered] = useState<TrendPoint | null>(null)
  const height = width < 520 ? 230 : 300
  const to = today()
  const span = Math.max(1, daysBetween(from, to))

  const { low, high, ticks } = useMemo(() => {
    const values = points.flatMap((p) => [p.value, p.trend])
    return axis(fromZero ? 0 : Math.min(...values), Math.max(...values))
  }, [points, fromZero])

  const gutter = Math.max(...ticks.map((t) => axisText(t).length)) * 7.4 + 12
  const x = (day: string) => 6 + (daysBetween(from, day) / span) * (width - gutter - 12)
  const y = (value: number) => TOP + (1 - (value - low) / (high - low)) * (height - TOP - BOTTOM)

  const nearest = (event: PointerEvent) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left
    return points.reduce((best, p) => (Math.abs(x(p.day) - at) < Math.abs(x(best.day) - at) ? p : best))
  }
  const hover = (point: TrendPoint | null) => {
    setHovered(point)
    onHover(point)
  }
  const chosen = points.find((p) => p.day === selected)

  return (
    <div ref={ref} className="chart">
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          onPointerMove={(event) => hover(nearest(event))}
          onPointerLeave={() => hover(null)}
          onClick={(event) => onSelect(nearest(event as unknown as PointerEvent).day)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="chart-grid" x1={0} x2={width - gutter} y1={y(tick)} y2={y(tick)} />
              <text className="chart-text" x={width} y={y(tick) + 4} textAnchor="end">
                {axisText(tick)}
              </text>
            </g>
          ))}
          {dateTicks(from, to, width < 520 ? 4 : 7).map(({ day, text }) => (
            <text key={day} className="chart-text" x={x(day)} y={height - 4} textAnchor={x(day) < 24 ? 'start' : 'middle'}>
              {text}
            </text>
          ))}
          {hovered && <line className="chart-cursor" x1={x(hovered.day)} x2={x(hovered.day)} y1={TOP} y2={height - BOTTOM} />}
          {/* A stem from each reading to the trend: long ones are just water. */}
          <path className="chart-stems" d={points.map((p) => `M${x(p.day).toFixed(1)} ${y(p.value).toFixed(1)}V${y(p.trend).toFixed(1)}`).join('')} />
          {points.map((p) => (
            <circle key={p.day} className="chart-reading" cx={x(p.day)} cy={y(p.value)} r={points.length > 90 ? 2 : 3} />
          ))}
          {segments(points).map((run) => (
            <path key={run[0]!.day} className="chart-trend" d={smooth(run.map((p) => [x(p.day), y(p.trend)]))} />
          ))}
          {hovered && <circle className="chart-hovered" cx={x(hovered.day)} cy={y(hovered.value)} r={5} />}
          {chosen && <circle className="chart-selected" cx={x(chosen.day)} cy={y(chosen.value)} r={6} />}
        </svg>
      )}
    </div>
  )
}

/** A curve through every point that never overshoots them (monotone cubic). */
function smooth(points: [number, number][]): string {
  const slope = points.slice(1).map(([px, py], i) => (py - points[i]![1]) / (px - points[i]![0]))
  const tangent = points.map((_, i) => {
    const before = slope[i - 1] ?? slope[i] ?? 0
    const after = slope[i] ?? before
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
  })
  return points
    .map(([px, py], i) => {
      if (!i) return `M${px.toFixed(1)} ${py.toFixed(1)}`
      const [ox, oy] = points[i - 1]!
      const third = (px - ox) / 3
      return `C${(ox + third).toFixed(1)} ${(oy + tangent[i - 1]! * third).toFixed(1)} ${(px - third).toFixed(1)} ${(py - tangent[i]! * third).toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}`
    })
    .join('')
}

/** Three to six round numbers that cover the values. */
function axis(min: number, max: number) {
  const spread = Math.max(max - min, Math.abs(max) * 0.01, 1)
  const rough = spread / 4
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * power).find((s) => s >= rough)!
  const low = Math.floor(min / step) * step
  const high = Math.max(Math.ceil(max / step) * step, low + step)
  const ticks = []
  for (let i = 0; low + i * step <= high + step / 1000; i++) ticks.push(low + i * step)
  return { low, high, ticks }
}

/** Weekly dates for a short range, the first of the month for a long one. */
function dateTicks(from: string, to: string, most: number) {
  const span = daysBetween(from, to)
  if (span <= 45) {
    const every = Math.ceil(span / most / 7) * 7
    const ticks = []
    for (let day = to; day > from; day = addDays(day, -every)) ticks.unshift({ day, text: shortDate(day) })
    return ticks.map((t) => (t.day === to ? { ...t, text: '' } : t))
  }
  const every = [1, 2, 3, 6, 12, 24].find((n) => span / 30.4 / n <= most) ?? 36
  const ticks = []
  const cursor = fromDay(from)
  cursor.setDate(1)
  cursor.setMonth(cursor.getMonth() + 1)
  while (toDay(cursor) <= to) {
    // Skip a label that would run into the axis on the right.
    if (cursor.getMonth() % Math.min(every, 12) === 0 && daysBetween(toDay(cursor), to) > span * 0.03) {
      const text = cursor.toLocaleDateString('en-GB', { month: 'short' })
      ticks.push({ day: toDay(cursor), text: cursor.getMonth() === 0 ? String(cursor.getFullYear()) : text })
    }
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return ticks
}
