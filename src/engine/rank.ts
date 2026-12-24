import type { Card, Catalogue, Currency, Reward } from '../catalogue/schema.ts'
import { listItems } from './items.ts'
import { periodFor, type IsoDate } from './periods.ts'
import {
  hasCompletion,
  heldCards,
  isActivated,
  isValidOn,
  matchesConditions,
  type Completion,
  type UserCard,
} from './user.ts'

export type PointValues = Partial<Record<Exclude<Currency, 'cash'>, number>>

export interface RankOptions {
  abroad?: boolean
  /** Cents per point. A currency that isn't given counts as 1. */
  pointValues?: PointValues
}

export type Hint =
  | { kind: 'activate'; rewardId: string; centsPerDollar: number }
  | { kind: 'portal'; rewardId: string; centsPerDollar: number }
  | { kind: 'answer-condition'; conditionId: string; question: string; centsPerDollar: number }
  | { kind: 'unused-credit'; creditId: string }
  | { kind: 'foreign-fee-unknown' }

export interface RankedCard {
  userCardId: string
  cardId: string
  /** The reward this rank is based on. Its rate, cap and exclusions explain it. */
  reward: Reward
  /** Value back per dollar, after any foreign transaction fee. Can be negative. */
  centsPerDollar: number
  /** Null when not abroad, or when the fee isn't confirmed. */
  foreignFeePercent: number | null
  /** Benefits for this purchase type, such as rental coverage. */
  benefitIds: string[]
  hints: Hint[]
}

const isUnknownFee = (r: RankedCard) => r.hints.some((h) => h.kind === 'foreign-fee-unknown')

/** The user's cards for one purchase type, best first. */
export function rankCards(
  categoryId: string,
  userCards: UserCard[],
  completions: Completion[],
  date: IsoDate,
  catalogue: Catalogue,
  { abroad = false, pointValues = {} }: RankOptions = {},
): RankedCard[] {
  const category = catalogue.categories.find((c) => c.id === categoryId)
  if (!category) throw new Error(`Unknown category: ${categoryId}`)
  const networks = category.acceptedNetworks?.networks
  const openCredits = listItems(userCards, completions, date, catalogue).filter(
    (i) => i.kind === 'credit',
  )

  const ranked = heldCards(userCards, catalogue)
    .filter(({ card }) => !networks || networks.includes(card.network))
    .flatMap(({ userCard, card }) => {
      const foreignFee = card.fees.find((f) => f.kind === 'foreign')
      const fee = abroad ? (foreignFee?.percent ?? 0) : 0
      const value = (r: Reward) =>
        r.rate * (r.currency === 'cash' ? 1 : (pointValues[r.currency] ?? 1)) - fee

      const capReached = (r: Reward) =>
        !!r.cap &&
        hasCompletion(
          completions,
          userCard.id,
          r.cap.group,
          'cap_reached',
          periodFor(r.cap.period, date)!.key,
        )
      const best = (rewards: Reward[]) =>
        rewards.reduce<Reward | undefined>((a, b) => (!a || value(b) > value(a) ? b : a), undefined)

      const possible = card.rewards.filter(
        (r) =>
          (r.categories.includes(categoryId) || r.categories.includes('*')) &&
          isValidOn(r, date) &&
          !(abroad && r.usOnly) &&
          !capReached(r),
      )
      const matching = possible.filter((r) => matchesConditions(r, userCard.conditions))
      const active = matching.filter((r) => isActivated(r, userCard.id, completions))
      const reward = best(active.filter((r) => r.channel !== 'portal'))
      if (!reward) return []

      const hints: Hint[] = []
      const better = (r: Reward | undefined): r is Reward => !!r && value(r) > value(reward)

      const toActivate = best(
        matching.filter(
          (r) =>
            r.channel !== 'portal' &&
            r.activation &&
            date <= r.activation.deadline &&
            !isActivated(r, userCard.id, completions),
        ),
      )
      if (better(toActivate)) {
        hints.push({ kind: 'activate', rewardId: toActivate.id, centsPerDollar: value(toActivate) })
      }

      const portal = best(active.filter((r) => r.channel === 'portal'))
      if (better(portal)) {
        hints.push({ kind: 'portal', rewardId: portal.id, centsPerDollar: value(portal) })
      }

      for (const condition of card.conditions) {
        if (userCard.conditions?.[condition.id] !== undefined) continue
        const answers = { ...userCard.conditions, [condition.id]: true }
        const ifYes = possible.filter(
          (r) =>
            r.when?.[condition.id] === true &&
            matchesConditions(r, answers) &&
            isActivated(r, userCard.id, completions),
        )
        // Compare like with like: a portal rate against today's portal rate.
        const direct = best(ifYes.filter((r) => r.channel !== 'portal'))
        const viaPortal = best(ifYes.filter((r) => r.channel === 'portal'))
        const currentPortal = Math.max(value(reward), portal ? value(portal) : -Infinity)
        const gain = better(direct)
          ? direct
          : viaPortal && value(viaPortal) > currentPortal
            ? viaPortal
            : undefined
        if (gain) {
          hints.push({
            kind: 'answer-condition',
            conditionId: condition.id,
            question: condition.question,
            centsPerDollar: value(gain),
          })
        }
      }

      for (const credit of card.credits) {
        const isOpen = openCredits.some(
          (i) => i.userCardId === userCard.id && i.itemId === credit.id,
        )
        if (isOpen && credit.categories.includes(categoryId) && !(abroad && credit.usOnly)) {
          hints.push({ kind: 'unused-credit', creditId: credit.id })
        }
      }

      if (abroad && !foreignFee) hints.push({ kind: 'foreign-fee-unknown' })

      return [
        {
          userCardId: userCard.id,
          cardId: card.id,
          reward,
          centsPerDollar: value(reward),
          foreignFeePercent: abroad ? (foreignFee?.percent ?? null) : null,
          benefitIds: relevantBenefits(card, categoryId),
          hints,
        } satisfies RankedCard,
      ]
    })

  const position = new Map(catalogue.cards.map((c, i) => [c.id, i]))
  return ranked.sort(
    (a, b) =>
      // A card whose foreign fee isn't confirmed can't be promised as the best.
      Number(isUnknownFee(a)) - Number(isUnknownFee(b)) ||
      b.centsPerDollar - a.centsPerDollar ||
      Number(b.benefitIds.length > 0) - Number(a.benefitIds.length > 0) ||
      Number(!!a.reward.cap) - Number(!!b.reward.cap) ||
      position.get(a.cardId)! - position.get(b.cardId)!,
  )
}

function relevantBenefits(card: Card, categoryId: string): string[] {
  return card.benefits.filter((b) => b.categories.includes(categoryId)).map((b) => b.id)
}
