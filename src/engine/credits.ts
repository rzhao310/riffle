import type { Catalogue } from '../catalogue/schema.ts'
import { listItems, type OpenItem } from './items.ts'
import type { IsoDate } from './periods.ts'
import { hasCompletion, type Completion, type UserCard } from './user.ts'

export interface MutedItem {
  userCardId: string
  itemId: string
}

export interface CreditRow extends OpenItem {
  kind: 'credit' | 'activation'
  key: string
  done: boolean
  muted: boolean
  /** A credit that must be enrolled in first, and hasn't been. */
  needsEnrollment: boolean
  amountCents: number | null
}

/** Every credit and activation for this period, done or not, soonest first. */
export function creditRows(
  userCards: UserCard[],
  completions: Completion[],
  muted: MutedItem[],
  date: IsoDate,
  catalogue: Catalogue,
): CreditRow[] {
  const credits = new Map(catalogue.cards.flatMap((c) => c.credits).map((c) => [c.id, c]))

  // With no completions, listItems returns everything, including what's done.
  return listItems(userCards, [], date, catalogue).flatMap((item) => {
    if (item.kind === 'enrollment') return []
    const { kind, userCardId, itemId, periodKey } = item
    const has = (k: Completion['kind'], period: string) =>
      hasCompletion(completions, userCardId, itemId, k, period)
    const done = !!periodKey && has(kind === 'credit' ? 'used' : 'activated', periodKey)
    const credit = credits.get(itemId)
    return [
      {
        ...item,
        kind,
        key: `${userCardId}/${itemId}`,
        done,
        muted: muted.some((m) => m.userCardId === userCardId && m.itemId === itemId),
        needsEnrollment: !!credit?.requiresEnrollment && !done && !has('enrolled', 'once'),
        amountCents: credit?.amountCents ?? null,
      },
    ]
  })
}

export function daysUntil(from: IsoDate, to: IsoDate): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
}

export interface NextDeadline {
  days: number
  amountCents: number
  count: number
  /** The card with the most to lose, used for the screen's colour. */
  cardId: string
}

/** What's at stake on the soonest deadline, or null when nothing is open. */
export function nextDeadline(rows: CreditRow[], date: IsoDate): NextDeadline | null {
  const open = rows.filter((r) => !r.done && !r.muted && r.deadline)
  if (!open.length) return null
  const soonest = open.filter((r) => r.deadline === open[0].deadline)
  const top = soonest.reduce((a, b) => ((b.amountCents ?? 0) > (a.amountCents ?? 0) ? b : a))
  return {
    days: daysUntil(date, open[0].deadline!),
    amountCents: soonest.reduce((sum, r) => sum + (r.amountCents ?? 0), 0),
    count: soonest.length,
    cardId: top.cardId,
  }
}
