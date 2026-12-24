import type { Card, Catalogue, Reward } from '../catalogue/schema.ts'
import { periodFor, type IsoDate } from './periods.ts'

export interface UserCard {
  id: string
  cardId: string
  anniversaryMonth?: number | null
  /** Answers to a card's conditions. A missing answer counts as "no". */
  conditions?: Record<string, boolean>
}

export interface Completion {
  userCardId: string
  /** A credit or reward id, or a cap group for "cap_reached". */
  itemId: string
  kind: 'used' | 'enrolled' | 'activated' | 'cap_reached'
  periodKey: string
  amountUsedCents?: number | null
}

export interface HeldCard {
  userCard: UserCard
  card: Card
}

/** Matches the user's cards to the catalogue, skipping ids it doesn't know. */
export function heldCards(userCards: UserCard[], catalogue: Catalogue): HeldCard[] {
  return userCards.flatMap((userCard) => {
    const card = catalogue.cards.find((c) => c.id === userCard.cardId)
    return card ? [{ userCard, card }] : []
  })
}

export function hasCompletion(
  completions: Completion[],
  userCardId: string,
  itemId: string,
  kind: Completion['kind'],
  periodKey: string,
): boolean {
  return completions.some(
    (c) =>
      c.userCardId === userCardId &&
      c.itemId === itemId &&
      c.kind === kind &&
      c.periodKey === periodKey,
  )
}

export function isValidOn(term: { validFrom?: string; validUntil?: string }, date: IsoDate) {
  return (!term.validFrom || term.validFrom <= date) && (!term.validUntil || date <= term.validUntil)
}

export function matchesConditions(reward: Reward, answers: Record<string, boolean> = {}): boolean {
  return Object.entries(reward.when ?? {}).every(([id, wanted]) => (answers[id] ?? false) === wanted)
}

/** Activation belongs to the quarter its reward covers, not the day it's done. */
export function activationPeriodKey(reward: Reward): string {
  return periodFor('quarterly', reward.validFrom!)!.key
}

export function isActivated(reward: Reward, userCardId: string, completions: Completion[]) {
  return (
    !reward.activation ||
    hasCompletion(completions, userCardId, reward.id, 'activated', activationPeriodKey(reward))
  )
}
