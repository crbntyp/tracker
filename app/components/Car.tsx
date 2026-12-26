import { useEffect, useState } from 'react'
import black from '../assets/cars/black.jpg'
import orange from '../assets/cars/orange.jpg'
import red from '../assets/cars/red.jpg'
import steel from '../assets/cars/steel.jpg'
import { addDays, daysBetween } from '../lib/dates.ts'
import './Car.css'

// All four are shot the same way: dead centre, lights on, wet tarmac below. A
// new one has to match, because the reading sits on the tarmac.
const GARAGE = [orange, black, red, steel]
const carFor = (day: string) => GARAGE[((daysBetween('2026-01-01', day) % GARAGE.length) + GARAGE.length) % GARAGE.length]!

/** One car a day. `flash` changes when a weight is logged and flares the lights. */
export default function Car({ day, flash = 0 }: { day: string; flash?: number }) {
  const [ready, setReady] = useState<string | null>(null)
  const src = carFor(day)

  // Yesterday's car, so stepping back a day doesn't wait for it.
  useEffect(() => void (new Image().src = carFor(addDays(day, -1))), [day])

  return (
    <div className="car" aria-hidden="true">
      <img key={src} src={src} alt="" className={ready === src ? 'car-lit' : ''} onLoad={() => setReady(src)} />
      {flash > 0 && <img key={`flash-${flash}`} src={src} alt="" className="car-flash" />}
    </div>
  )
}
