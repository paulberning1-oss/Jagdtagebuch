// Vollbild-Fenster: „Vergrößern“ von Kalendern/Übersichten und Auswahl-Fenster (z. B. „Meine Wildarten“).
// Schließen per großem Knopf oben rechts oder Escape. Für alle Kalender/Übersichten nutzbar:
//   <Zoomable title="Jahreskalender Rehwild">{(big) => <YearBar rows={…} big={big} />}</Zoomable>
import { Maximize2, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Bildschirmfüllendes Fenster mit Titel und „Schließen“ */
export function Overlay({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div className="fixed inset-0 z-[5500] flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label={title}>
      <div className="pt-safe flex items-center gap-2 border-b border-line bg-panel px-4 py-2">
        <h2 className="min-w-0 flex-1 text-xl font-bold">{title}</h2>
        <button className="btn btn-primary !min-h-12 shrink-0" onClick={onClose} autoFocus>
          <X className="size-6" /> Schließen
        </button>
      </div>
      <div className="pb-safe flex-1 overflow-auto p-4">{children}</div>
    </div>,
    document.body,
  )
}

export function Zoomable({ title, children, action }: { title: string; children: (big: boolean) => ReactNode; action?: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="mb-2 flex items-center gap-2">
        <h2 className="min-w-0 flex-1 text-lg font-bold">{title}</h2>
        {action}
        <button className="btn !min-h-11 shrink-0 !px-3 !text-base" onClick={() => setOpen(true)} aria-label={`${title} vergrößern`}>
          <Maximize2 className="size-5" /> Groß
        </button>
      </div>
      {children(false)}
      {open && (
        <Overlay title={title} onClose={() => setOpen(false)}>
          {children(true)}
        </Overlay>
      )}
    </>
  )
}
