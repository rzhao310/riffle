import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'

interface Props {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

/** A panel from the bottom. Close it by dragging down, tapping outside, or Escape. */
export function Sheet({ open, title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useRef<{ id: number; startY: number; lastY: number; lastT: number; v: number } | null>(
    null,
  )

  useEffect(() => {
    const el = dialog.current!
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  const down = (e: PointerEvent) => {
    if (drag.current || (e.target as Element).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, v: 0 }
    dialog.current!.style.transition = 'none'
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const dt = e.timeStamp - d.lastT
    if (dt > 0) d.v = (e.clientY - d.lastY) / dt
    d.lastY = e.clientY
    d.lastT = e.timeStamp
    const dy = e.clientY - d.startY
    // Follows the finger down, resists going up.
    dialog.current!.style.transform = `translateY(${dy > 0 ? dy : dy / 6}px)`
  }
  const end = (e: PointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    const el = dialog.current!
    const dy = d.lastY - d.startY
    const flick = d.v > 0.4 && e.timeStamp - d.lastT < 80
    // Clearing these lets CSS carry on from where the finger left off.
    el.style.transition = ''
    el.style.transform = ''
    if (e.type !== 'pointercancel' && dy > 0 && (flick || dy > el.offsetHeight * 0.35)) onClose()
  }

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <div className="sheet-body">
        <div
          className="sheet-top"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          <h2>{title}</h2>
          <button type="button" className="quiet" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
