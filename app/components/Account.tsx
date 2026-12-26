import { SIGN_OUT_URL } from '../lib/api.ts'
import { today } from '../lib/dates.ts'
import type { Bootstrap, Settings } from '../lib/types.ts'
import Segmented from './Segmented.tsx'
import './Account.css'

const UNIT_OPTIONS = [
  { value: 'kg', label: 'kg' },
  { value: 'lbs', label: 'lb' },
  { value: 'st', label: 'st and lb' },
] as const

export default function Account({ data, onSettings }: { data: Bootstrap; onSettings: (settings: Settings) => void }) {
  const { user, settings } = data
  const name = user.name || user.email

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ settings, entries: data.entries }, null, 2)], { type: 'application/json' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `trckr-${today()}.json` })
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <button className="account-button" popoverTarget="account" aria-label="Account and settings">
        {user.picture ? <img src={user.picture} alt="" referrerPolicy="no-referrer" /> : name.charAt(0).toUpperCase()}
      </button>
      <div id="account" className="account" popover="auto">
        <p>
          <strong>{name}</strong>
          <span>{user.email}</span>
        </p>
        <Segmented label="Weight unit" options={UNIT_OPTIONS} value={settings.weightUnit} onChange={(weightUnit) => onSettings({ ...settings, weightUnit })} />
        <button className="quiet-button" onClick={download}>
          Download my data
        </button>
        <a className="quiet-button" href={SIGN_OUT_URL}>
          Sign out
        </a>
      </div>
    </>
  )
}
