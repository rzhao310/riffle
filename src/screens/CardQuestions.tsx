import { catalogue } from '../catalogue/index.ts'
import type { Card } from '../catalogue/schema.ts'
import type { UserCard } from '../engine/user.ts'
import { update } from '../store/index.ts'
import { updateCard } from '../store/state.ts'
import { monthName } from '../ui/copy.ts'

export const needsMonth = (card: Card) => card.credits.some((c) => c.cadence === 'anniversary')
export const hasQuestions = (cardId: string) => {
  const card = catalogue.cards.find((c) => c.id === cardId)
  return !!card && (needsMonth(card) || card.conditions.length > 0)
}

/** Only what this card needs to give right answers. */
export function CardQuestions({ card, userCard }: { card: Card; userCard: UserCard }) {
  const save = (change: Parameters<typeof updateCard>[2]) =>
    update((s) => updateCard(s, userCard.id, change))

  return (
    <div className="questions">
      {card.conditions.map((c) => (
        <fieldset key={c.id}>
          <legend>{c.question}</legend>
          <div className="choice">
            {[true, false].map((answer) => (
              <label key={String(answer)}>
                <input
                  type="radio"
                  name={`${userCard.id}-${c.id}`}
                  checked={userCard.conditions?.[c.id] === answer}
                  onChange={() => save({ conditions: { ...userCard.conditions, [c.id]: answer } })}
                />
                <span>{answer ? 'Yes' : 'No'}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {needsMonth(card) && (
        <label className="month">
          <span>Which month did you open your {card.shortName}?</span>
          <select
            value={userCard.anniversaryMonth ?? ''}
            onChange={(e) => save({ anniversaryMonth: Number(e.target.value) || null })}
          >
            <option value="">Not set</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 1}>
                {monthName(i + 1)}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  )
}
