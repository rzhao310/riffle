import { useState } from 'react'
import { catalogue } from '../catalogue/index.ts'
import { update, useStore } from '../store/index.ts'
import { addCard, removeCard } from '../store/state.ts'
import { cardStyle } from '../ui/cardColors.ts'
import { go, useThemeColor } from '../ui/hooks.ts'
import { CardQuestions, hasQuestions } from './CardQuestions.tsx'

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { cards } = useStore()
  const [asking, setAsking] = useState(false)
  const questions = cards.filter((c) => hasQuestions(c.cardId))
  useThemeColor('#17142b')

  const next = () => {
    if (!asking && questions.length) setAsking(true)
    else {
      go('pick')
      onDone()
    }
  }

  return (
    <main className="screen onboarding">
      <section className="field">
        <div className="field-top">
          <p>Riffle</p>
          {asking && (
            <button type="button" className="outline" onClick={() => setAsking(false)}>
              Back
            </button>
          )}
        </div>
        <h1 className="giant small">{asking ? 'Quick questions' : 'Pick your cards'}</h1>
        <p className="field-line">
          {asking
            ? 'These change what you earn. You can skip them.'
            : 'No card numbers. Just which ones you carry.'}
        </p>
      </section>

      <div className="scroll list">
        {asking ? (
          questions.map((u) => {
            const card = catalogue.cards.find((c) => c.id === u.cardId)!
            return (
              <section key={u.id} style={cardStyle(card.id)}>
                <h2>{card.shortName}</h2>
                <CardQuestions card={card} userCard={u} />
              </section>
            )
          })
        ) : (
          <ul className="choose">
            {catalogue.cards.map((c) => {
              const held = cards.find((h) => h.cardId === c.id)
              return (
                <li key={c.id} style={cardStyle(c.id)}>
                  <button
                    type="button"
                    aria-pressed={!!held}
                    onClick={() =>
                      update((s) => (held ? removeCard(s, held.id) : addCard(s, c.id)))
                    }
                  >
                    <span>{c.shortName}</span>
                    <small>{c.issuer}</small>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <div className="dock">
        <button type="button" className="primary" disabled={!cards.length} onClick={next}>
          {!cards.length
            ? 'Choose at least one'
            : asking || !questions.length
              ? 'Start using Riffle'
              : 'Next'}
        </button>
      </div>
    </main>
  )
}
