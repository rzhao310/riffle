import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { glanceNote, rateOf } from '../src/ui/copy.ts'
import './flood.css'
import { cardOf, catalogue, categories, prefersReducedMotion, usePick } from './usePick.ts'

interface Origin {
  x: number
  y: number
}

export function Flood() {
  const pick = usePick()
  const { category, ranked, abroad } = pick
  const [best, backup] = ranked
  const card = cardOf(best.cardId)
  const rate = rateOf(best.reward)
  const field = useRef<HTMLElement>(null)
  const flood = useRef<HTMLDivElement>(null)
  // Null origin means don't animate: first load and keyboard use.
  const origin = useRef<Origin | null>(null)
  const [settled, setSettled] = useState(card.id)

  useLayoutEffect(() => {
    if (settled === card.id) return
    const from = origin.current
    if (!from || !flood.current) {
      setSettled(card.id)
      return
    }
    const at = `at ${from.x}px ${from.y}px`
    const animation = flood.current.animate(
      prefersReducedMotion()
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ clipPath: `circle(0 ${at})` }, { clipPath: `circle(150% ${at})` }],
      { duration: 280, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    )
    animation.onfinish = () => setSettled(card.id)
    return () => animation.cancel()
  }, [card.id, settled])

  const from = (e: MouseEvent) => {
    const box = field.current!.getBoundingClientRect()
    origin.current = e.detail === 0 ? null : { x: e.clientX - box.left, y: e.clientY - box.top }
  }

  return (
    <main className="flood-screen">
      <section ref={field} className="field" data-card={settled} aria-label="Best card">
        <div ref={flood} className="wash" data-card={card.id}>
          <div className="field-top">
            <h1>{category.label}</h1>
            <button
              type="button"
              role="switch"
              aria-checked={abroad}
              onClick={(e) => {
                from(e)
                pick.toggleAbroad()
              }}
            >
              Abroad
            </button>
          </div>
          <p className="field-name">
            {card.shortName.split(' ').map((word) => (
              <span key={word}>{word} </span>
            ))}
          </p>
          <p className="field-rate">
            <strong>{rate.value}</strong> {rate.unit}
            {backup && (
              <span className="field-backup">
                or {cardOf(backup.cardId).shortName} {rateOf(backup.reward).value}
              </span>
            )}
          </p>
          <p className="field-note">{glanceNote(best, catalogue)}</p>
        </div>
      </section>

      <div className="tiles" role="group" aria-label="What are you buying?">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            data-card={card.id}
            aria-pressed={c === category}
            onClick={(e) => {
              from(e)
              pick.choose(c.id)
            }}
          >
            {c.label}
          </button>
        ))}
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {pick.spoken}
      </p>
    </main>
  )
}
