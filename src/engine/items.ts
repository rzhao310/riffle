import type { Catalogue } from '../catalogue/schema.ts'
import { periodFor, type IsoDate } from './periods.ts'
import {
  activationPeriodKey,
  hasCompletion,
  heldCards,
  isActivated,
  isValidOn,
  matchesConditions,
  type Completion,
  type UserCard,
} from './user.ts'

export interface OpenItem {
  kind: 'credit' | 'enrollment' | 'activation'
  userCardId: string
  cardId: string
  /** The credit or reward id. */
  itemId: string
  /** Null for an anniversary credit until the user gives the month. */
  periodKey: string | null
  /** Last day to act, inclusive. Null when unknown or when there isn't one. */
  deadline: IsoDate | null
  needsAnniversaryMonth: boolean
}

function earliest(a: IsoDate | null, b: IsoDate | undefined): IsoDate | null {
  if (!a || !b) return a ?? b ?? null
  return a < b ? a : b
}

/** Everything the user can still act on, soonest deadline first. */
export function listItems(
  userCards: UserCard[],
  completions: Completion[],
  date: IsoDate,
  catalogue: Catalogue,
): OpenItem[] {
  const items: OpenItem[] = []

  for (const { userCard, card } of heldCards(userCards, catalogue)) {
    const base = { userCardId: userCard.id, cardId: card.id }

    for (const credit of card.credits) {
      if (!isValidOn(credit, date)) continue
      const period = periodFor(credit.cadence, date, userCard.anniversaryMonth)
      if (period && hasCompletion(completions, userCard.id, credit.id, 'used', period.key)) continue
      const deadline = earliest(period?.end ?? null, credit.validUntil)
      const item = {
        ...base,
        itemId: credit.id,
        deadline,
        needsAnniversaryMonth: period === null,
      }
      items.push({ ...item, kind: 'credit', periodKey: period?.key ?? null })
      if (
        credit.requiresEnrollment &&
        !hasCompletion(completions, userCard.id, credit.id, 'enrolled', 'once')
      ) {
        items.push({ ...item, kind: 'enrollment', periodKey: 'once' })
      }
    }

    for (const reward of card.rewards) {
      if (!reward.activation || !matchesConditions(reward, userCard.conditions)) continue
      const opensOn = reward.activation.opensOn ?? reward.validFrom!
      if (date < opensOn || date > reward.activation.deadline) continue
      if (isActivated(reward, userCard.id, completions)) continue
      items.push({
        ...base,
        kind: 'activation',
        itemId: reward.id,
        periodKey: activationPeriodKey(reward),
        deadline: reward.activation.deadline,
        needsAnniversaryMonth: false,
      })
    }
  }

  const sortKey = (i: OpenItem) => i.deadline ?? '9999-12-31'
  return items.sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0))
}
