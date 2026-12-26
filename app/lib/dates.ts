// Days are plain 'YYYY-MM-DD' strings in local time. They sort correctly as
// text, and never go through toISOString(), which would shift them to UTC and
// file a late-night weigh-in under the wrong day.

const pad = (n: number) => String(n).padStart(2, '0')

export const toDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function fromDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

export const today = () => toDay(new Date())

export function addDays(day: string, n: number): string {
  const d = fromDay(day)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

/** Whole days from a to b. Rounded, so clock changes don't matter. */
export const daysBetween = (a: string, b: string) => Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000)

const format = (day: string, options: Intl.DateTimeFormatOptions) => fromDay(day).toLocaleDateString('en-GB', options)

export const weekday = (day: string) => format(day, { weekday: 'long' })

/** '26 December', with the year only when it isn't this one. */
export function longDate(day: string): string {
  const sameYear = day.slice(0, 4) === today().slice(0, 4)
  return format(day, { day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) })
}

export function shortDate(day: string): string {
  const sameYear = day.slice(0, 4) === today().slice(0, 4)
  return format(day, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** 'Today', 'Yesterday' or 'Monday'. */
export function dayName(day: string): string {
  const ago = daysBetween(day, today())
  return ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : weekday(day)
}

export const clockTime = () => {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** The month as Monday-first weeks. Days outside the month are null. */
export function monthGrid(month: string): (string | null)[] {
  const first = fromDay(`${month}-01`)
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const cells: (string | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= length; d++) cells.push(`${month}-${pad(d)}`)
  while (cells.length % 7) cells.push(null)
  return cells
}

export const monthOf = (day: string) => day.slice(0, 7)

export function addMonths(month: string, n: number): string {
  const d = fromDay(`${month}-01`)
  d.setMonth(d.getMonth() + n)
  return monthOf(toDay(d))
}

export const monthName = (month: string) => format(`${month}-01`, { month: 'long', year: 'numeric' })
