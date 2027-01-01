import { useEffect, useRef, type ReactNode } from 'react'
import Icon from './Icon.tsx'
import './Sheet.css'

type Props = { title: string; onClose: () => void; onBack?: () => void; children: ReactNode }

/** A dialog: in the middle of a big screen, up from the bottom of a phone. */
export default function Sheet({ title, onClose, onBack, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
    // Straight to typing with a keyboard. On a phone it would cover the list.
    if (matchMedia('(pointer: fine)').matches) dialog.current?.querySelector<HTMLElement>('[data-first]')?.focus()
  }, [])

  return (
    <dialog ref={dialog} className="sheet" aria-label={title} onClose={onClose} onClick={(event) => event.target === dialog.current && dialog.current?.close()}>
      <div className="sheet-frame">
        <header className="sheet-head">
          {onBack && (
            <button className="icon-button" onClick={onBack} aria-label="Back">
              <Icon name="left" />
            </button>
          )}
          <h2>{title}</h2>
          <button className="icon-button" onClick={() => dialog.current?.close()} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
