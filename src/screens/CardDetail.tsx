import { useState, type ReactNode } from 'react'
import { catalogue } from '../catalogue/index.ts'
import type { Card, Source } from '../catalogue/schema.ts'
import type { UserCard } from '../engine/user.ts'
import { update } from '../store/index.ts'
import { removeCard } from '../store/state.ts'
import { cardColor, cardStyle } from '../ui/cardColors.ts'
import { capText, categoryNames, dollars, exclusionText, feeText, longDate, rateOf, shortDate } from '../ui/copy.ts'
import { go, useThemeColor, useToday } from '../ui/hooks.ts'
import { Sheet } from '../ui/Sheet.tsx'
import { CardQuestions, hasQuestions } from './CardQuestions.tsx'

const CADENCE = {
  monthly: 'every month',
  quarterly: 'every quarter',
  semiannual: 'every half year',
  annual: 'every year',
  anniversary: 'every card year',
  once: 'once',
}

export function CardDetail({ card, userCard }: { card: Card; userCard: UserCard }) {
  const date = useToday()
  const [removing, setRemoving] = useState(false)
  useThemeColor(cardColor(card.id).fill)
  const current = (t: { validUntil?: string }) => !t.validUntil || t.validUntil >= date
  const fees = feeText(card)
  const feeSource = (kind: string) => card.fees.find((f) => f.kind === kind)?.source

  return (
    <main className="screen" style={cardStyle(card.id)}>
      <section className="field">
        <div className="field-top">
          <a className="outline" href="#/cards">
            Back
          </a>
        </div>
        <h1 className="giant small">{card.shortName}</h1>
        <p className="field-line">{fees.join(' · ')}</p>
      </section>

      <div className="scroll list">
        {hasQuestions(card.id) && (
          <section>
            <h2>About your card</h2>
            <CardQuestions card={card} userCard={userCard} />
          </section>
        )}

        <section>
          <h2>Earns</h2>
          <ul>
            {card.rewards.filter(current).map((r) => {
              const rate = rateOf(r)
              const condition = Object.entries(r.when ?? {})[0]
              return (
                <Term
                  key={r.id}
                  value={rate.value}
                  title={categoryNames(r.categories, catalogue)}
                  source={r.source}
                  notes={[
                    r.channel === 'portal' && `Booked through ${card.issuer} travel`,
                    condition &&
                      `${condition[1] ? 'With' : 'Without'} ${card.conditions.find((c) => c.id === condition[0])!.label}`,
                    r.validFrom && r.validUntil
                      ? `${shortDate(r.validFrom)} to ${longDate(r.validUntil)}${r.activation ? ', once activated' : ''}`
                      : r.validUntil && `Until ${longDate(r.validUntil)}`,
                    capText(r),
                    r.usOnly && 'U.S. only',
                    r.exclusions.length > 0 && exclusionText(r),
                  ]}
                />
              )
            })}
          </ul>
        </section>

        {card.credits.some(current) && (
          <section>
            <h2>Credits</h2>
            <ul>
              {card.credits.filter(current).map((c) => (
                <Term
                  key={c.id}
                  value={c.amountCents ? dollars(c.amountCents) : ''}
                  title={c.title}
                  source={c.source}
                  notes={[
                    c.validUntil
                      ? `Until ${longDate(c.validUntil)}`
                      : `Resets ${CADENCE[c.cadence]}`,
                    c.howTo,
                  ]}
                />
              ))}
            </ul>
          </section>
        )}

        {card.benefits.length > 0 && (
          <section>
            <h2>Travel cover</h2>
            <ul>
              {card.benefits.map((b) => (
                <Term
                  key={b.id}
                  title={b.kind === 'rental-coverage' ? 'Rental cars' : 'Trips'}
                  source={b.source}
                  notes={[b.summary]}
                />
              ))}
            </ul>
          </section>
        )}

        <section>
          <h2>Fees</h2>
          <ul>
            <Term title={fees[0]} source={feeSource('annual')} notes={[]} />
            <Term title={fees[1]} source={feeSource('foreign')} notes={[]} />
          </ul>
        </section>

        <p className="fine">Issuers change terms. Confirm in the {card.issuer} app.</p>
        <button type="button" className="danger" onClick={() => setRemoving(true)}>
          Remove this card
        </button>
      </div>

      <Sheet
        open={removing}
        onClose={() => setRemoving(false)}
        title={`Remove ${card.shortName}?`}
      >
        <p className="sheet-text">This also deletes the credits you’ve ticked for it.</p>
        <button
          type="button"
          className="danger"
          onClick={() => {
            go('cards')
            update((s) => removeCard(s, userCard.id))
          }}
        >
          Remove card
        </button>
      </Sheet>
    </main>
  )
}

interface TermProps {
  value?: string
  title: string
  notes: ReactNode[]
  source?: Source
}

function Term({ value, title, notes, source }: TermProps) {
  return (
    <li className="term">
      <p className="term-title">
        {title}
        {value && <strong>{value}</strong>}
      </p>
      {notes.filter(Boolean).map((n) => (
        <p key={String(n)}>{n}</p>
      ))}
      {source && (
        <a href={source.url} target="_blank" rel="noreferrer">
          Source, checked {longDate(source.checkedOn)}
          <span className="sr-only">, for {title}</span>
        </a>
      )}
    </li>
  )
}
