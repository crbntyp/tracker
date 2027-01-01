import { today, weekday } from '../lib/dates.ts'
import { useAutosave } from '../lib/hooks.ts'
import type { Entry, EntryChanges } from '../lib/types.ts'
import './DayLog.css'

type Props = {
  day: string
  entries: Entry[]
  save: (day: string, changes: EntryChanges) => Promise<boolean>
  notify: (text: string, action?: { label: string; run: () => void }) => void
}

/** Everything but the weight and the food. All of it optional, and all of it saves itself. */
export default function DayLog({ day, entries, save, notify }: Props) {
  const entry = entries.find((e) => e.date === day)
  const lastSupplements = entries.findLast((e) => e.date < day && e.supplements)?.supplements

  return (
    <section className="day-log" aria-label="Rest of the day">
      <h2>{day === today() ? 'The rest of today' : `The rest of ${weekday(day)}`}</h2>
      {/* Keyed by day: each field starts fresh, and saves itself as it leaves. */}
      <Steps key={`steps-${day}`} saved={entry?.steps ?? null} onSave={(steps) => save(day, { steps })} notify={notify} />

      <label className="day-row">
        <span>Gym, or a walk over 3 km</span>
        <input type="checkbox" role="switch" className="switch" checked={entry?.gym ?? false} onChange={(event) => save(day, { gym: event.target.checked })} />
      </label>

      <Supplements key={`supplements-${day}`} saved={entry?.supplements ?? ''} last={lastSupplements} onSave={(supplements) => save(day, { supplements })} />
      <Diary key={`diary-${day}`} saved={entry?.diary ?? ''} onSave={(diary) => save(day, { diary })} />
    </section>
  )
}

function Steps({ saved, onSave, notify }: { saved: number | null; onSave: (steps: number | null) => void; notify: Props['notify'] }) {
  const draft = useAutosave(saved?.toString() ?? '', (text) => {
    const steps = text === '' ? null : Number(text)
    if (steps !== null && steps > 200_000) notify('Steps can be up to 200,000. That one was not saved.')
    else onSave(steps)
  })
  return (
    <label className="day-row">
      <span>Steps</span>
      <input
        className="field field--short number"
        inputMode="numeric"
        placeholder="0"
        value={draft.text}
        onChange={(event) => draft.change(event.target.value.replace(/\D/g, ''))}
        onBlur={draft.flush}
      />
    </label>
  )
}

function Supplements({ saved, last, onSave }: { saved: string; last?: string; onSave: (text: string) => void }) {
  const draft = useAutosave(saved, onSave)
  return (
    <div className="day-block">
      <label htmlFor="supplements">Supplements</label>
      <input id="supplements" className="field" maxLength={1000} placeholder="Vitamin D, creatine" value={draft.text} onChange={(event) => draft.change(event.target.value)} onBlur={draft.flush} />
      {last && !draft.text && (
        <button className="quiet-button" onClick={() => draft.change(last)}>
          Same as last time: {last}
        </button>
      )}
    </div>
  )
}

function Diary({ saved, onSave }: { saved: string; onSave: (text: string) => void }) {
  const draft = useAutosave(saved, onSave)
  return (
    <div className="day-block">
      <label htmlFor="diary">Diary</label>
      <textarea id="diary" className="field" rows={3} maxLength={20000} placeholder="Anything worth remembering" value={draft.text} onChange={(event) => draft.change(event.target.value)} onBlur={draft.flush} />
    </div>
  )
}
