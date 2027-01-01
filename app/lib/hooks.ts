import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api, ApiError } from './api.ts'
import type { Bootstrap, Entry, EntryChanges, Settings } from './types.ts'

export type Toast = { id: number; text: string; action?: { label: string; run: () => void } }
type Status = 'loading' | 'signed-out' | 'failed' | 'ready'

const blank = (date: string): Entry => ({ date, weight: null, meals: null, diary: '', gym: false, supplements: '', steps: null })

/** All server data. Changes show at once, and are undone if saving fails. */
export function useTrckr() {
  const [status, setStatus] = useState<Status>('loading')
  const [data, setData] = useState<Bootstrap | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const latest = useRef(data)
  latest.current = data
  // Days as the server last had them, which is what a failed save goes back to.
  const stored = useRef(new Map<string, Entry>())
  // One save at a time: a meal is sent whole, so two foods added quickly must
  // not arrive in the wrong order.
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const newest = useRef(new Map<string, number>())
  const saves = useRef(0)

  const notify = useCallback((text: string, action?: Toast['action']) => setToast({ id: Date.now(), text, action }), [])
  const dismiss = useCallback(() => setToast(null), [])

  const load = useCallback(() => {
    setStatus((s) => (s === 'ready' ? s : 'loading'))
    api.load().then(
      (loaded) => {
        stored.current = new Map(loaded.entries.map((entry) => [entry.date, entry]))
        setData(loaded)
        setStatus('ready')
      },
      (error) => setStatus((s) => (error instanceof ApiError && error.status === 401 ? 'signed-out' : s === 'ready' ? s : 'failed')),
    )
  }, [])

  useEffect(load, [load])

  // An installed app can stay open for days. Catch up when it comes back.
  useEffect(() => {
    let hiddenAt = 0
    const onChange = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > 10 * 60_000) load()
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [load])

  const put = useCallback((day: string, changes: EntryChanges) => {
    setData((d) => {
      if (!d) return d
      const next = { ...(d.entries.find((e) => e.date === day) ?? blank(day)), ...changes }
      const entries = [...d.entries.filter((e) => e.date !== day), next].sort((a, b) => a.date.localeCompare(b.date))
      return { ...d, entries }
    })
  }, [])

  const save = useCallback(
    async (day: string, changes: EntryChanges): Promise<boolean> => {
      const fields = Object.keys(changes) as (keyof EntryChanges)[]
      const id = ++saves.current
      for (const field of fields) newest.current.set(`${day} ${field}`, id)
      put(day, changes)
      const sent = queue.current.then(() => api.saveEntry(day, changes))
      queue.current = sent.catch(() => {})
      try {
        stored.current.set(day, await sent)
        return true
      } catch (error) {
        // A newer change to the same field carries this one with it.
        const before = stored.current.get(day) ?? blank(day)
        put(day, Object.fromEntries(fields.filter((f) => newest.current.get(`${day} ${f}`) === id).map((f) => [f, before[f]])))
        if (error instanceof ApiError && error.status === 401) setStatus('signed-out')
        else notify((error as Error).message, { label: 'Try again', run: () => void save(day, changes) })
        return false
      }
    },
    [notify, put],
  )

  const saveSettings = useCallback(
    async (settings: Settings) => {
      const before = latest.current?.settings
      setData((d) => d && { ...d, settings })
      try {
        await api.saveSettings(settings)
      } catch (error) {
        setData((d) => d && before ? { ...d, settings: before } : d)
        notify((error as Error).message)
      }
    },
    [notify],
  )

  return { status, data, toast, notify, dismiss, load, save, saveSettings }
}

/** The element's width, kept up to date, so SVGs can be drawn in real pixels. */
export function useWidth<T extends Element>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (!ref.current) return
    setWidth(ref.current.getBoundingClientRect().width)
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/**
 * Text that saves itself: a moment after typing stops, on blur, when the field
 * goes away (a different day was picked) and when the app is put away.
 */
export function useAutosave(saved: string, commit: (text: string) => void, delay = 1200) {
  const [text, setText] = useState(saved)
  const box = useRef({ text: saved, saved, commit })
  box.current.commit = commit

  const flush = useCallback(() => {
    const b = box.current
    if (b.text === b.saved) return
    b.saved = b.text
    b.commit(b.text)
  }, [])

  const change = useCallback((next: string) => {
    box.current.text = next
    setText(next)
  }, [])

  useEffect(() => {
    if (box.current.text === box.current.saved) return
    const timer = setTimeout(flush, delay)
    return () => clearTimeout(timer)
  }, [text, delay, flush])

  useEffect(() => {
    const onHide = () => document.hidden && flush()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      flush()
    }
  }, [flush])

  return { text, change, flush }
}
