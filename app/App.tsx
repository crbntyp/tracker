import { useEffect, useState } from 'react'
import wordmark from './assets/crbntyp.svg?raw'
import Account from './components/Account.tsx'
import Calendar from './components/Calendar.tsx'
import DayLog from './components/DayLog.tsx'
import Food from './components/Food.tsx'
import Icon from './components/Icon.tsx'
import SignIn from './components/SignIn.tsx'
import Trend from './components/Trend.tsx'
import WeighIn from './components/WeighIn.tsx'
import { today } from './lib/dates.ts'
import { useTrckr, type Toast } from './lib/hooks.ts'

export default function App() {
  const { status, data, toast, notify, dismiss, load, save, saveSettings } = useTrckr()
  const [day, setDay] = useCurrentDay()

  return (
    <div className="app">
      {status === 'signed-out' ? (
        <SignIn />
      ) : !data ? (
        <main className="waiting" aria-busy={status === 'loading'}>
          <p className="wordmark">
            trckr<span>__</span>
          </p>
          {status === 'failed' && (
            <>
              <p>trckr couldn't load. Check your connection.</p>
              <button className="primary-button" onClick={load}>
                Try again
              </button>
            </>
          )}
        </main>
      ) : (
        <>
          <div className="cockpit">
            <header className="top">
              <span className="wordmark">
                trckr<span>__</span>
              </span>
              {day !== today() && (
                <button className="text-button" onClick={() => setDay(today())}>
                  Back to today
                </button>
              )}
              <Account data={data} onSettings={saveSettings} />
            </header>
            <WeighIn day={day} onDay={setDay} entries={data.entries} unit={data.settings.weightUnit} save={save} notify={notify} />
          </div>
          <main className="paper">
            <div className="day">
              <Food day={day} entries={data.entries} save={save} notify={notify} />
              <DayLog day={day} entries={data.entries} save={save} notify={notify} />
            </div>
            <Trend entries={data.entries} unit={data.settings.weightUnit} day={day} onDay={setDay} />
            <Calendar entries={data.entries} unit={data.settings.weightUnit} day={day} onDay={setDay} />
          </main>
        </>
      )}
      <footer className="credit">
        <a href="https://crbntyp.com" target="_blank" rel="noopener" aria-label="crbntyp" dangerouslySetInnerHTML={{ __html: wordmark }} />
      </footer>
      {toast && <ToastBar key={toast.id} toast={toast} onDone={dismiss} />}
    </div>
  )
}

/** The chosen day. If the app is left open past midnight, today moves on too. */
function useCurrentDay() {
  const [state, setState] = useState(() => ({ day: today(), now: today() }))
  useEffect(() => {
    const check = () => setState((s) => (s.now === today() ? s : { day: s.day === s.now ? today() : s.day, now: today() }))
    const timer = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  const setDay = (day: string) => setState((s) => ({ ...s, day: day > today() ? today() : day }))
  return [state.day, setDay] as const
}

function ToastBar({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, toast.action ? 8000 : 5000)
    return () => clearTimeout(timer)
  }, [toast, onDone])
  return (
    <div className="toast" role="status">
      <p>{toast.text}</p>
      {toast.action && (
        <button className="text-button" onClick={() => { onDone(); toast.action!.run() }}>
          {toast.action.label}
        </button>
      )}
      <button className="icon-button icon-button--small" onClick={onDone} aria-label="Dismiss">
        <Icon name="close" size={16} />
      </button>
    </div>
  )
}
