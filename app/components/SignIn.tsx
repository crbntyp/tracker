import { useState } from 'react'
import { SIGN_IN_URL } from '../lib/api.ts'
import { today } from '../lib/dates.ts'
import { readingText } from '../lib/units.ts'
import Car from './Car.tsx'
import Dial from './Dial.tsx'
import { Figures } from './WeighIn.tsx'
import './SignIn.css'

const PROBLEMS: Record<string, string> = {
  cancelled: 'Google sign-in was cancelled.',
  expired: 'That sign-in took too long. Try again.',
  failed: "Google sign-in didn't work. Try again in a minute.",
}

export default function SignIn() {
  const [kg, setKg] = useState(78.4)
  const problem = PROBLEMS[new URLSearchParams(location.search).get('signin') ?? '']

  return (
    <main className="sign-in cockpit">
      <Car day={today()} />
      <h1 className="wordmark">
        trckr<span>__</span>
      </h1>
      <p className="sign-in-reading" aria-hidden="true">
        <Figures text={readingText(kg, 'kg')} />
      </p>
      <Dial kg={kg} unit="kg" onChange={setKg} />
      <div className="sign-in-foot">
        <p>No fucking adverts, just you tracking your thing.</p>
        {problem && <p role="alert" className="sign-in-problem">{problem}</p>}
        <a className="primary-button" href={SIGN_IN_URL}>
          Continue with Google
        </a>
        {import.meta.env.DEV && (
          <a className="text-button" href="/dev/login.php">
            Local test user
          </a>
        )}
      </div>
    </main>
  )
}
