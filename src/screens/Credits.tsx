import { useId, useState } from 'react'
import { catalogue } from '../catalogue/index.ts'
import { creditRows, daysUntil, nextDeadline, type CreditRow } from '../engine/credits.ts'
import { update, useStore } from '../store/index.ts'
import { setDone, setMuted } from '../store/state.ts'
import { cardColor, cardStyle } from '../ui/cardColors.ts'
import { categoryNames, daysLeft, dollars, monthSpan, rateOf } from '../ui/copy.ts'
import { useThemeColor, useToday } from '../ui/hooks.ts'

const SOON_DAYS = 7

export function Credits() {
  const { cards, completions, muted } = useStore()
  const date = useToday()
  const rows = creditRows(cards, completions, muted, date, catalogue)
  // Rows ticked on this visit stay put, so the list never moves under a finger.
  const [doneBefore] = useState(() => new Set(rows.filter((r) => r.done).map((r) => r.key)))

  const visible = rows.filter((r) => !r.muted)
  const inDone = (r: CreditRow) => r.done && doneBefore.has(r.key)
  const isSoon = (r: CreditRow) => !!r.deadline && daysUntil(date, r.deadline) <= SOON_DAYS
  const groups = [
    { title: 'Ending soon', rows: visible.filter((r) => !inDone(r) && isSoon(r)) },
    { title: 'Open', rows: visible.filter((r) => !inDone(r) && !isSoon(r)) },
    { title: 'Done', rows: visible.filter(inDone) },
  ].filter((g) => g.rows.length)
  const hidden = rows.filter((r) => r.muted)

  const next = nextDeadline(rows, date)
  const color = next?.cardId ?? 'none'
  useThemeColor(cardColor(color).fill)
  const when =
    next && (next.days === 0 ? 'today' : next.days === 1 ? 'by tomorrow' : `in the next ${next.days} days`)

  return (
    <main className="screen">
      <section className="field" style={cardStyle(color)}>
        <div className="field-top">
          <h1>Credits</h1>
        </div>
        <p className="giant">
          {!next ? 'All done' : next.amountCents ? dollars(next.amountCents) : `${next.count} to do`}
        </p>
        <p className="field-line">
          {!next
            ? rows.length
              ? 'Nothing left to use right now.'
              : 'Your cards don’t have credits to track.'
            : next.amountCents
              ? `in credits to use ${when}`
              : when}
        </p>
      </section>

      <div className="scroll list">
        {groups.map((g) => (
          <section key={g.title}>
            <h2>{g.title}</h2>
            <ul>
              {g.rows.map((r) => (
                <Row key={r.key} row={r} date={date} />
              ))}
            </ul>
          </section>
        ))}
        {hidden.length > 0 && (
          <details className="hidden-rows">
            <summary>Hidden ({hidden.length})</summary>
            <ul>
              {hidden.map((r) => (
                <li key={r.key} className="plain-row">
                  <span>{titleOf(r)}</span>
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => update((s) => setMuted(s, r, false))}
                  >
                    Show<span className="sr-only"> {titleOf(r)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </main>
  )
}

const cardOf = (r: CreditRow) => catalogue.cards.find((c) => c.id === r.cardId)!
const rewardOf = (r: CreditRow) => cardOf(r).rewards.find((x) => x.id === r.itemId)
const creditOf = (r: CreditRow) => cardOf(r).credits.find((x) => x.id === r.itemId)

function titleOf(r: CreditRow): string {
  const reward = rewardOf(r)
  return reward ? `Activate ${rateOf(reward).value} for ${monthSpan(reward.validFrom!, reward.validUntil!)}` : creditOf(r)!.title
}

function Row({ row, date }: { row: CreditRow; date: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const card = cardOf(row)
  const reward = rewardOf(row)
  const detail = reward
    ? `${categoryNames(reward.categories, catalogue)}. Activate with ${card.issuer} before you buy.`
    : creditOf(row)!.howTo
  const { userCardId, itemId, periodKey, deadline } = row

  const tick = (done: boolean) =>
    update((s) =>
      setDone(
        s,
        {
          userCardId,
          itemId,
          kind: row.kind === 'credit' ? 'used' : 'activated',
          periodKey: periodKey!,
          amountUsedCents: row.kind === 'credit' ? row.amountCents : null,
        },
        done,
      ),
    )
  const enrolled = () =>
    update((s) => setDone(s, { userCardId, itemId, kind: 'enrolled', periodKey: 'once' }, true))

  const status = row.done
    ? row.kind === 'credit'
      ? 'Used'
      : 'Activated'
    : row.needsAnniversaryMonth
      ? 'Needs your anniversary month'
      : deadline
        ? daysLeft(daysUntil(date, deadline), deadline)
        : null

  return (
    <li className="credit" style={cardStyle(card.id)} data-done={row.done}>
      <label className="tick">
        <input
          type="checkbox"
          checked={row.done}
          disabled={!periodKey}
          aria-labelledby={`${id}-title`}
          onChange={(e) => tick(e.target.checked)}
        />
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12.5 10 17.5 19 7" />
        </svg>
      </label>
      <button
        type="button"
        className="credit-main"
        aria-expanded={open}
        aria-controls={`${id}-more`}
        onClick={() => setOpen(!open)}
      >
        <span className="credit-title" id={`${id}-title`}>
          {titleOf(row)}
        </span>
        {row.amountCents && <span className="credit-amount">{dollars(row.amountCents)}</span>}
        <span className="credit-sub">
          {[card.shortName, status, row.needsEnrollment && 'Enroll first'].filter(Boolean).join(' · ')}
        </span>
      </button>
      <div id={`${id}-more`} className="credit-more" hidden={!open}>
        <p>{detail}</p>
        <div className="actions">
          {row.needsAnniversaryMonth && (
            <a className="quiet" href={`#/cards/${card.id}`}>
              Add month
            </a>
          )}
          {row.needsEnrollment && (
            <button type="button" className="quiet" onClick={enrolled}>
              I’ve enrolled
            </button>
          )}
          <button
            type="button"
            className="quiet"
            onClick={() => update((s) => setMuted(s, row, true))}
          >
            Hide this
          </button>
        </div>
      </div>
    </li>
  )
}
