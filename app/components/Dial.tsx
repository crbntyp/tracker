import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useWidth } from '../lib/hooks.ts'
import { clampKg, fromUnit, MAX_KG, MIN_KG, tickText, toUnit, UNITS, weightText, type Unit } from '../lib/units.ts'
import './Dial.css'

const TICK = 12 // pixels between ticks, where the tape faces you
// How far round the drum the edges of the window are, in radians. A quarter
// turn (1.57) would be the tape seen exactly edge-on.
const EDGE = 1.22
const HEIGHT = 132

type Props = {
  kg: number
  unit: Unit
  onChange: (kg: number) => void
  /** The previous reading, marked on the tape. */
  previousKg?: number | null
  /** Changes when a reading is logged, which revs the dial. */
  revs?: number
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A strip speedometer, for weight. Drag it, flick it, or use the arrow keys; the
 * reading is whatever sits under the needle. When the value changes from
 * outside (another day, a typed number) it swings there like a real gauge.
 */
export default function Dial({ kg, unit, onChange, previousKg, revs = 0 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const { step, major, middle } = UNITS[unit]
  const toTicks = useCallback((value: number) => toUnit(value, unit) / step, [unit, step])

  // Position along the tape in ticks. Fractional while it is moving.
  const [position, setPosition] = useState(() => toTicks(kg) - (calm() ? 0 : 26))
  const pos = useRef(position)
  const frame = useRef(0)
  const held = useRef(false) // a finger, or the flick after it, is in charge
  const drag = useRef({ x: 0, t: 0, speed: 0 })
  const shownUnit = useRef(unit)
  const revved = useRef(revs)

  const move = useCallback((next: number) => {
    pos.current = next
    setPosition(next)
  }, [])

  const emit = useCallback(
    (ticks: number) => onChange(clampKg(fromUnit(Math.round(ticks) * step, unit))),
    [onChange, step, unit],
  )

  // Follow the value when something else changes it.
  useEffect(() => {
    if (held.current) return
    const target = toTicks(kg)
    cancelAnimationFrame(frame.current)
    if (calm() || shownUnit.current !== unit) {
      shownUnit.current = unit
      move(target)
      return
    }
    // A blip of the throttle: up a few ticks, then back to exactly where it was.
    let speed = revved.current === revs ? 0 : 150
    revved.current = revs
    let last = performance.now()
    const swing = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000)
      last = now
      speed += (130 * (target - pos.current) - 13 * speed) * dt
      if (Math.abs(target - pos.current) < 0.02 && Math.abs(speed) < 0.2) return move(target)
      move(pos.current + speed * dt)
      frame.current = requestAnimationFrame(swing)
    }
    frame.current = requestAnimationFrame(swing)
    return () => cancelAnimationFrame(frame.current)
  }, [kg, unit, revs, toTicks, move])

  const limit = useCallback(
    (ticks: number) => Math.min(toTicks(MAX_KG), Math.max(toTicks(MIN_KG), ticks)),
    [toTicks],
  )

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    cancelAnimationFrame(frame.current)
    held.current = true
    drag.current = { x: event.clientX, t: event.timeStamp, speed: 0 }
  }

  const onPointerMove = (event: PointerEvent) => {
    if (!held.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const d = drag.current
    const ticks = (d.x - event.clientX) / TICK
    const dt = Math.max(1, event.timeStamp - d.t)
    drag.current = { x: event.clientX, t: event.timeStamp, speed: 0.6 * (ticks / dt) + 0.4 * d.speed }
    move(limit(pos.current + ticks))
    emit(pos.current)
  }

  const onPointerUp = (event: PointerEvent) => {
    if (!held.current) return
    const resting = event.timeStamp - drag.current.t > 80
    const flick = resting || calm() ? 0 : drag.current.speed * 220
    const target = Math.round(limit(pos.current + flick))
    const glide = () => {
      const left = target - pos.current
      if (Math.abs(left) < 0.03) {
        move(target)
        emit(target)
        held.current = false
        return
      }
      move(pos.current + left * 0.16)
      emit(pos.current)
      frame.current = requestAnimationFrame(glide)
    }
    glide()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const jump = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: major, PageDown: -major }[event.key]
    if (!jump) return
    event.preventDefault()
    emit(limit(toTicks(kg) + jump))
  }

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const centre = Math.max(1, width / 2) // zero until it has been measured
  const radius = centre / Math.sin(EDGE)
  const reach = (EDGE * radius) / TICK
  // The face is wrapped round a drum, so ticks bunch up as they turn away.
  const angle = (ticks: number) => ((ticks - position) * TICK) / radius
  const at = (ticks: number) => centre + radius * Math.sin(angle(ticks))
  const lines = { minor: '', middle: '', major: '' }
  const labels: { ticks: number; text: string }[] = []
  for (let i = Math.ceil(limit(position - reach)); i <= limit(position + reach); i++) {
    const kind = i % major === 0 ? 'major' : i % middle === 0 ? 'middle' : 'minor'
    lines[kind] += `M${at(i).toFixed(1)} 0v${kind === 'major' ? 46 : kind === 'middle' ? 34 : 22}`
    if (kind === 'major') labels.push({ ticks: i, text: tickText(i * step, unit) })
  }

  return (
    <div
      ref={ref}
      className="dial"
      role="slider"
      tabIndex={0}
      aria-label="Weight"
      aria-valuemin={MIN_KG}
      aria-valuemax={MAX_KG}
      aria-valuenow={kg}
      aria-valuetext={weightText(kg, unit)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    >
      <svg width={width} height={HEIGHT} aria-hidden="true">
        <path className="dial-minor" d={lines.minor} />
        <path className="dial-middle" d={lines.middle} />
        <path className="dial-major" d={lines.major} />
        {labels.map(({ ticks, text }) => (
          <text
            key={ticks}
            className={text.includes('st') ? 'dial-label dial-label--stone' : 'dial-label'}
            transform={`translate(${at(ticks).toFixed(1)} 86) scale(${Math.cos(angle(ticks)).toFixed(3)} 1)`}
          >
            {text}
          </text>
        ))}
        {previousKg != null && Math.abs(angle(toTicks(previousKg))) < EDGE && <path className="dial-previous" d={`M${at(toTicks(previousKg)).toFixed(1)} ${HEIGHT - 13}l7 13h-14z`} />}
      </svg>
      <span className="dial-pointer" aria-hidden="true" />
    </div>
  )
}
