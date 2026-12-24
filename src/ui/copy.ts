import type { Catalogue, Reward } from '../catalogue/schema.ts'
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

const dollars = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`

export function capText(reward: Reward): string | null {
  if (!reward.cap) return null
  const period = reward.cap.period === 'annual' ? 'year' : 'quarter'
  return `On up to ${dollars(reward.cap.amountCents)} a ${period}`
}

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

/** Everything worth knowing, most important first. */
export function notesFor(ranked: RankedCard, catalogue: Catalogue): string[] {
  const cap = capText(ranked.reward)
  return [
    ...(ranked.foreignFeePercent ? [`${ranked.foreignFeePercent}% foreign fee applies`] : []),
    ...ranked.hints.map((h) => hintText(h, ranked, catalogue)),
    ...(ranked.reward.exclusions.length ? [`Not: ${ranked.reward.exclusions.join(', ')}`] : []),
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
