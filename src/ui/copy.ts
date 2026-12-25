import type { Card, Catalogue, Reward } from '../catalogue/schema.ts'
import type { Hint, RankedCard } from '../engine/rank.ts'

/** Turns ranking results into the words people read. Terms come from the catalogue. */

export interface Rate {
  value: string
  unit: string
}

export function rateOf(reward: Reward): Rate {
  return reward.currency === 'cash'
    ? { value: `${reward.rate}%`, unit: 'back' }
    : { value: `${reward.rate}×`, unit: 'points' }
}

export const dollars = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`

export function capText(reward: Reward): string | null {
  if (!reward.cap) return null
  const period = reward.cap.period === 'annual' ? 'year' : 'quarter'
  return `On up to ${dollars(reward.cap.amountCents)} a ${period}`
}

export const exclusionText = (reward: Reward) => `Exclusions: ${reward.exclusions.join('; ')}`

function hintText(hint: Hint, ranked: RankedCard, catalogue: Catalogue): string {
  const card = catalogue.cards.find((c) => c.id === ranked.cardId)!
  const rate = (id: string) => rateOf(card.rewards.find((r) => r.id === id)!).value
  switch (hint.kind) {
    case 'activate':
      return `Activate to earn ${rate(hint.rewardId)}`
    case 'portal':
      return `${rate(hint.rewardId)} if you book through ${card.issuer} travel`
    case 'answer-condition':
      return hint.question
    case 'unused-credit': {
      const credit = card.credits.find((c) => c.id === hint.creditId)!
      return credit.amountCents
        ? `${credit.title}: ${dollars(credit.amountCents)} unused`
        : `${credit.title}: unused`
    }
    case 'foreign-fee-unknown':
      return 'We couldn’t confirm its foreign fee'
  }
}

/** The one line worth reading at checkout, if there is one. */
export function glanceNote(ranked: RankedCard, catalogue: Catalogue): string | null {
  if (ranked.foreignFeePercent) return `${ranked.foreignFeePercent}% foreign fee applies`
  return ranked.hints.length ? hintText(ranked.hints[0], ranked, catalogue) : capText(ranked.reward)
}

/** A card that would beat the best one if the user activated it. */
export function activationTip(ranked: RankedCard[], catalogue: Catalogue): string | null {
  for (const r of ranked.slice(1)) {
    const hint = r.hints.find((h) => h.kind === 'activate')
    if (!hint || hint.centsPerDollar <= ranked[0].centsPerDollar) continue
    const card = catalogue.cards.find((c) => c.id === r.cardId)!
    const reward = card.rewards.find((x) => x.id === hint.rewardId)!
    return `${card.shortName} earns ${rateOf(reward).value} once activated`
  }
  return null
}

/** Everything worth knowing, most important first. */
export function notesFor(ranked: RankedCard, catalogue: Catalogue): string[] {
  const cap = capText(ranked.reward)
  return [
    ...(ranked.foreignFeePercent ? [`${ranked.foreignFeePercent}% foreign fee applies`] : []),
    ...ranked.hints.map((h) => hintText(h, ranked, catalogue)),
    ...(ranked.reward.exclusions.length ? [exclusionText(ranked.reward)] : []),
    ...(cap ? [cap] : []),
  ]
}

export function announcement(label: string, ranked: RankedCard[], catalogue: Catalogue): string {
  const name = (r: RankedCard) => catalogue.cards.find((c) => c.id === r.cardId)!.shortName
  const say = (r: RankedCard) => {
    const { rate, currency } = r.reward
    const earns =
      currency === 'cash' ? `${rate}% back` : `${rate} ${rate === 1 ? 'point' : 'points'} per dollar`
    return `${name(r)}, ${earns}`
  }
  if (!ranked.length) return `${label}: none of your cards work here.`
  const backup = ranked[1] ? ` Backup: ${say(ranked[1])}.` : ''
  return `${label}: use ${say(ranked[0])}.${backup}`
}

export function categoryNames(ids: string[], catalogue: Catalogue): string {
  return ids
    .map((id) =>
      id === '*' ? 'Everything else' : catalogue.categories.find((c) => c.id === id)!.label,
    )
    .join(', ')
}

const format = (options: Intl.DateTimeFormatOptions) => (date: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(new Date(date))
export const shortDate = format({ month: 'short', day: 'numeric' })
export const longDate = format({ month: 'short', day: 'numeric', year: 'numeric' })
const shortMonth = format({ month: 'short' })
/** Such as "Oct–Dec". */
export const monthSpan = (from: string, to: string) => `${shortMonth(from)}–${shortMonth(to)}`
export const monthName = (month: number) =>
  format({ month: 'long' })(`2000-${String(month).padStart(2, '0')}-01`)

export function daysLeft(days: number, deadline: string): string {
  if (days === 0) return 'Ends today'
  if (days === 1) return 'Ends tomorrow'
  return days <= 31 ? `${days} days left` : `Until ${shortDate(deadline)}`
}

export function feeText(card: Card): string[] {
  const annual = card.fees.find((f) => f.kind === 'annual')
  const foreign = card.fees.find((f) => f.kind === 'foreign')
  return [
    !annual
      ? 'Annual fee not confirmed'
      : annual.amountCents
        ? `${dollars(annual.amountCents)} a year`
        : 'No annual fee',
    !foreign
      ? 'Foreign fee not confirmed'
      : foreign.percent
        ? `${foreign.percent}% foreign fee`
        : 'No foreign fee',
  ]
}
