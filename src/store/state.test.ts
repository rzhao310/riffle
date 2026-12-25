import { describe, expect, it } from 'vitest'
import { addCard, emptyState, parseState, removeCard, setDone, setMuted, updateCard } from './state.ts'

const tick = { userCardId: 'a', itemId: 'x', kind: 'used', periodKey: '2028-02' } as const

describe('saved state', () => {
  it('survives a round trip', () => {
    let s = addCard(emptyState, 'a')
    s = updateCard(s, 'a', { anniversaryMonth: 3, conditions: { is_member: true } })
    s = setMuted(setDone(s, { ...tick, amountUsedCents: 1000 }, true), tick, true)
    expect(parseState(JSON.stringify(s))).toEqual(s)
  })

  it.each([null, '', 'not json', '{}', '{"version":2}'])('starts fresh from %j', (text) => {
    expect(parseState(text)).toEqual(emptyState)
  })
})

describe('changes', () => {
  it('adds a card once', () => {
    expect(addCard(addCard(emptyState, 'a'), 'a').cards).toHaveLength(1)
  })

  it('removes a card with its ticks and hidden items, and nothing else', () => {
    let s = addCard(addCard(emptyState, 'a'), 'b')
    s = setDone(setDone(s, tick, true), { ...tick, userCardId: 'b' }, true)
    s = setMuted(s, tick, true)
    expect(removeCard(s, 'a')).toMatchObject({
      cards: [{ id: 'b' }],
      completions: [{ userCardId: 'b' }],
      muted: [],
    })
  })

  it('ticks once and unticks only that period', () => {
    let s = setDone(setDone(emptyState, tick, true), tick, true)
    expect(s.completions).toHaveLength(1)
    s = setDone(s, { ...tick, periodKey: '2028-03' }, true)
    expect(setDone(s, tick, false).completions).toMatchObject([{ periodKey: '2028-03' }])
  })
})
