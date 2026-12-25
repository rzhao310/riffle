import { z } from 'zod'
import type { UserCard } from '../engine/user.ts'

/** Mirrors the Supabase tables in PLAN.md, so Phase 2 can swap the storage. */
const stateSchema = z.object({
  version: z.literal(1),
  cards: z.array(
    z.object({
      id: z.string(),
      cardId: z.string(),
      anniversaryMonth: z.int().min(1).max(12).nullish(),
      conditions: z.record(z.string(), z.boolean()).optional(),
    }),
  ),
  completions: z.array(
    z.object({
      userCardId: z.string(),
      itemId: z.string(),
      kind: z.enum(['used', 'enrolled', 'activated', 'cap_reached']),
      periodKey: z.string(),
      amountUsedCents: z.int().nullish(),
    }),
  ),
  muted: z.array(z.object({ userCardId: z.string(), itemId: z.string() })),
  categoryId: z.string().nullable(),
})

export type State = z.infer<typeof stateSchema>
type NewCompletion = State['completions'][number]

export const emptyState: State = {
  version: 1,
  cards: [],
  completions: [],
  muted: [],
  categoryId: null,
}

/** Reads saved text. Anything missing or damaged starts fresh. */
export function parseState(text: string | null): State {
  if (!text) return emptyState
  try {
    const result = stateSchema.safeParse(JSON.parse(text))
    return result.success ? result.data : emptyState
  } catch {
    return emptyState
  }
}

export function addCard(state: State, cardId: string): State {
  if (state.cards.some((c) => c.cardId === cardId)) return state
  return { ...state, cards: [...state.cards, { id: cardId, cardId }] }
}

/** Removing a card also removes its ticks and hidden items. */
export function removeCard(state: State, userCardId: string): State {
  const others = (x: { userCardId: string }) => x.userCardId !== userCardId
  return {
    ...state,
    cards: state.cards.filter((c) => c.id !== userCardId),
    completions: state.completions.filter(others),
    muted: state.muted.filter(others),
  }
}

export function updateCard(
  state: State,
  userCardId: string,
  change: Partial<Pick<UserCard, 'anniversaryMonth' | 'conditions'>>,
): State {
  return {
    ...state,
    cards: state.cards.map((c) => (c.id === userCardId ? { ...c, ...change } : c)),
  }
}

export function setDone(state: State, completion: NewCompletion, done: boolean): State {
  const rest = state.completions.filter(
    (c) =>
      c.userCardId !== completion.userCardId ||
      c.itemId !== completion.itemId ||
      c.kind !== completion.kind ||
      c.periodKey !== completion.periodKey,
  )
  return { ...state, completions: done ? [...rest, completion] : rest }
}

export function setMuted(
  state: State,
  { userCardId, itemId }: { userCardId: string; itemId: string },
  muted: boolean,
): State {
  const rest = state.muted.filter((m) => m.userCardId !== userCardId || m.itemId !== itemId)
  return { ...state, muted: muted ? [...rest, { userCardId, itemId }] : rest }
}
