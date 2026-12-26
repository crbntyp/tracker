import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, addMonths, daysBetween, monthGrid } from './dates.ts'
import { segments, weeklyRate, withTrend } from './trend.ts'
import { changeText, parseWeight, readingText, storedToKg, tickText, tinyWeight, weightText } from './units.ts'

test('days survive clock changes, month ends and leap years', () => {
  assert.equal(addDays('2026-03-28', 1), '2026-03-29')
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2)
  assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2)
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
  assert.equal(addMonths('2026-12', 1), '2027-01')
  assert.equal(addMonths('2026-01', -1), '2025-12')
})

test('month grid starts on Monday and is whole weeks', () => {
  const feb = monthGrid('2027-02') // 1 Feb 2027 is a Monday
  assert.equal(feb[0], '2027-02-01')
  assert.equal(feb.length, 28)
  const aug = monthGrid('2027-08') // 1 Aug 2027 is a Sunday
  assert.equal(aug[6], '2027-08-01')
  assert.equal(aug.length % 7, 0)
})

test('weights read back exactly as typed, in every unit', () => {
  for (let tenths = 500; tenths <= 1500; tenths++) {
    const kg = (tenths / 10).toFixed(1)
    assert.equal(readingText(parseWeight(kg, 'kg')!, 'kg'), kg)
    const lb = (tenths / 10 + 60).toFixed(1)
    assert.equal(readingText(parseWeight(lb, 'lbs')!, 'lbs'), lb)
  }
  for (let st = 8; st < 25; st++) for (let t = 0; t < 140; t++) {
    const text = `${st} st ${(t / 10).toFixed(1)}`
    assert.equal(readingText(parseWeight(text, 'st')!, 'st'), text)
  }
})

test('stone never shows 14 lb', () => {
  for (let kg = 50; kg < 150; kg += 0.01) {
    assert.doesNotMatch(readingText(kg, 'st'), / 14\./)
    assert.doesNotMatch(tinyWeight(kg, 'st'), /st14$/)
  }
})

test('typed weights are forgiving, and refuse nonsense', () => {
  assert.equal(parseWeight('86,4', 'kg'), 86.4)
  assert.equal(parseWeight(' 86.4 kg', 'kg'), 86.4)
  assert.equal(parseWeight('13 8.4', 'st'), parseWeight('13st 8.4lb', 'st'))
  for (const bad of ['', 'abc', '0', '9000']) assert.equal(parseWeight(bad, 'kg'), null)
})

test('labels', () => {
  assert.equal(weightText(86.4, 'kg'), '86.4 kg')
  assert.equal(changeText(-1.24, 'kg'), '1.2 kg')
  assert.equal(tickText(182, 'st'), '13st')
  assert.equal(tickText(183, 'st'), '1')
  assert.equal(Math.round(storedToKg(190, 'lbs') * 10) / 10, 86.2)
})

test('trend smooths noise, and restarts after a long gap', () => {
  const steady = withTrend([0, 1, 2, 3, 4].map((n) => ({ day: addDays('2026-01-01', n), value: 80 })))
  assert.ok(steady.every((p) => Math.abs(p.trend - 80) < 1e-9))
  const spike = withTrend([{ day: '2026-01-01', value: 80 }, { day: '2026-01-02', value: 82 }])
  assert.ok(spike[1]!.trend < 80.3)
  const gap = withTrend([{ day: '2026-01-01', value: 90 }, { day: '2026-04-01', value: 80 }])
  assert.equal(gap[1]!.trend, 80)
  assert.equal(segments(gap).length, 2)
})

test('weekly rate needs enough recent readings', () => {
  const losing = [0, 5, 10, 15, 20].map((n) => ({ day: addDays('2026-01-01', n), value: 90 - n * 0.1 }))
  assert.ok(Math.abs(weeklyRate(losing, '2026-01-21')! + 0.7) < 1e-9)
  assert.equal(weeklyRate(losing, '2026-06-01'), null)
  assert.equal(weeklyRate(losing.slice(0, 2), '2026-01-10'), null)
})
