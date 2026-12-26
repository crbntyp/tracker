import type { Bootstrap, Entry, EntryChanges, Settings } from './types.ts'

const BASE = import.meta.env.BASE_URL

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE}api/${path}`, body === undefined ? undefined : {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new ApiError("Can't reach trckr. Check your connection and try again.", 0)
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    throw new ApiError(data?.error ?? 'trckr sent back something unreadable. Try again.', response.status)
  }
  return data
}

export const api = {
  load: () => request<Bootstrap>('bootstrap.php'),
  saveEntry: (day: string, changes: EntryChanges) => request<Entry>(`entries.php?date=${day}`, changes),
  saveSettings: (settings: Partial<Settings>) => request<Settings>('settings.php', settings),
}

export const SIGN_IN_URL = `${BASE}auth/google`
export const SIGN_OUT_URL = `${BASE}auth/logout`
