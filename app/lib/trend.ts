import { daysBetween } from './dates.ts'

export type Point = { day: string; value: number }
export type TrendPoint = Point & { trend: number }

// How quickly the trend follows new readings. Daily weight swings by a kilo or
// so on water alone; ten days is slow enough to ignore that.
const SMOOTHING_DAYS = 10

// Longer than this without a reading and the line is a guess, so it is broken.
export const GAP_DAYS = 28

/**
 * Smooths by time, not by count. An average of 'the last 7 readings' covers a
 * week for someone who logs daily and two months for someone who doesn't.
 * After a long gap it starts again, so it isn't dragged back by old readings.
 */
export function withTrend(points: Point[]): TrendPoint[] {
  let trend = 0
  return points.map((point, i) => {
    const previous = points[i - 1]
    const gap = previous ? daysBetween(previous.day, point.day) : Infinity
    trend = gap > GAP_DAYS ? point.value : trend + (1 - Math.exp(-gap / SMOOTHING_DAYS)) * (point.value - trend)
    return { ...point, trend }
  })
}

/** Splits at long gaps, so the chart never draws a line through missing months. */
export function segments<T extends Point>(points: T[]): T[][] {
  const out: T[][] = []
  for (const point of points) {
    const run = out.at(-1)
    if (run && daysBetween(run.at(-1)!.day, point.day) <= GAP_DAYS) run.push(point)
    else out.push([point])
  }
  return out
}

/**
 * Change per week over the last four weeks of readings (least squares), or null
 * when there is too little to say: fewer than 3 readings or under 10 days.
 */
export function weeklyRate(points: Point[], asOf: string): number | null {
  const recent = points.filter((p) => p.day <= asOf && daysBetween(p.day, asOf) <= 28)
  if (recent.length < 3 || daysBetween(recent[0]!.day, recent.at(-1)!.day) < 10) return null
  const xs = recent.map((p) => daysBetween(recent[0]!.day, p.day))
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length
  const my = recent.reduce((a, p) => a + p.value, 0) / recent.length
  const top = recent.reduce((a, p, i) => a + (xs[i]! - mx) * (p.value - my), 0)
  const bottom = xs.reduce((a, x) => a + (x - mx) ** 2, 0)
  return (top / bottom) * 7
}
