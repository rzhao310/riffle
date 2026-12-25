import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { catalogue } from '../catalogue/index.ts'
import { rankCards } from '../engine/rank.ts'
import { update, useStore } from '../store/index.ts'
import { cardColor, cardStyle } from '../ui/cardColors.ts'
import { activationTip, announcement, glanceNote, rateOf } from '../ui/copy.ts'
import { prefersReducedMotion, useThemeColor, useToday } from '../ui/hooks.ts'
import { RankSheet } from './RankSheet.tsx'

const { categories } = catalogue
const cardOf = (id: string) => catalogue.cards.find((c) => c.id === id)!
const NO_CARD = 'none'

export function Pick() {
  const { cards, completions, categoryId } = useStore()
  const date = useToday()
  const [abroad, setAbroad] = useState(false)
  const [ranking, setRanking] = useState(false)
  const [spoken, setSpoken] = useState('')

  const category = categories.find((c) => c.id === categoryId) ?? categories[0]
  const rank = (id: string, isAbroad: boolean) =>
    rankCards(id, cards, completions, date, catalogue, { abroad: isAbroad })
  const ranked = rank(category.id, abroad)
  const [best, backup] = ranked
  const cardId = best?.cardId ?? NO_CARD
  const { field, wash, settled, floodFrom } = useFlood(cardId)
  useThemeColor(cardColor(cardId).fill)

  const say = (id: string, isAbroad: boolean) => {
    const label = categories.find((c) => c.id === id)!.label
    setSpoken(announcement(isAbroad ? `${label}, abroad` : label, rank(id, isAbroad), catalogue))
  }
  const choose = (e: MouseEvent, id: string) => {
    floodFrom(e)
    update((s) => ({ ...s, categoryId: id }))
    say(id, abroad)
  }
  const toggleAbroad = (e: MouseEvent) => {
    floodFrom(e)
    setAbroad(!abroad)
    say(category.id, !abroad)
  }

  const rate = best && rateOf(best.reward)
  const note = best && (activationTip(ranked, catalogue) ?? glanceNote(best, catalogue))

  return (
    <main className="screen pick">
      <section ref={field} className="field" style={cardStyle(settled)} aria-label="Best card">
        <div ref={wash} className="wash" style={cardStyle(cardId)}>
          <div className="field-top">
            <h1>{category.label}</h1>
            <button
              type="button"
              role="switch"
              aria-checked={abroad}
              className="outline"
              onClick={toggleAbroad}
            >
              Abroad
            </button>
          </div>
          <p className="giant two-line">
            {(best ? cardOf(cardId).shortName : 'No match').split(' ').map((word) => (
              <span key={word}>{word} </span>
            ))}
          </p>
          {rate ? (
            <p className="field-rate">
              <strong>{rate.value}</strong> {rate.unit}
              {backup && (
                <span className="push">
                  or {cardOf(backup.cardId).shortName} {rateOf(backup.reward).value}
                </span>
              )}
            </p>
          ) : (
            <p className="field-rate">None of your cards are accepted here.</p>
          )}
          <div className="field-foot">
            <p>{note}</p>
            {cards.length > 1 && (
              <button type="button" className="outline" onClick={() => setRanking(true)}>
                All {cards.length} ranked
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="tiles scroll" role="group" aria-label="What are you buying?">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            style={cardStyle(cardId)}
            aria-pressed={c === category}
            onClick={(e) => choose(e, c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <RankSheet
        open={ranking}
        onClose={() => setRanking(false)}
        title={abroad ? `${category.label}, abroad` : category.label}
        category={category}
        ranked={ranked}
        held={cards}
      />
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {spoken}
      </p>
    </main>
  )
}

/** Floods the new card's colour out from the tapped button. */
function useFlood(cardId: string) {
  const field = useRef<HTMLElement>(null)
  const wash = useRef<HTMLDivElement>(null)
  // Null means don't animate: first load and keyboard use.
  const origin = useRef<{ x: number; y: number } | null>(null)
  const [settled, setSettled] = useState(cardId)

  useLayoutEffect(() => {
    if (settled === cardId) return
    const from = origin.current
    const at = from && `at ${from.x}px ${from.y}px`
    const frames = prefersReducedMotion()
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ clipPath: `circle(0 ${at})` }, { clipPath: `circle(150% ${at})` }]
    const animation = wash.current!.animate(frames, {
      duration: from ? 280 : 0,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    })
    animation.onfinish = () => setSettled(cardId)
    return () => animation.cancel()
  }, [cardId, settled])

  const floodFrom = (e: MouseEvent) => {
    const box = field.current!.getBoundingClientRect()
    origin.current = e.detail === 0 ? null : { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  return { field, wash, settled, floodFrom }
}
