import { describe, expect, it } from 'vitest'
import { done, hold, testCatalogue } from './fixtures.ts'
import { rankCards, type RankOptions } from './rank.ts'
import type { Completion, UserCard } from './user.ts'

const DATE = '2028-02-05'
const rank = (
  category: string,
  cards: UserCard[],
  { completions = [], date = DATE, ...options }: RankOptions & {
    completions?: Completion[]
    date?: string
  } = {},
) => rankCards(category, cards, completions, date, testCatalogue, options)
const kinds = (r: ReturnType<typeof rank>[number]) => r.hints.map((h) => h.kind)

describe('basics', () => {
  it('ranks by value and falls back to the base rate', () => {
    const result = rank('food', [hold('flat'), hold('points')])
    expect(result.map((r) => r.reward.id)).toEqual(['points-food', 'flat-base'])
  })

  it('drops cards the merchant does not accept', () => {
    const result = rank('visa-only', [hold('flat'), hold('points'), hold('rotating')])
    expect(result.map((r) => r.cardId)).toEqual(['flat'])
  })

  it('returns nothing for no cards and rejects an unknown category', () => {
    expect(rank('food', [])).toEqual([])
    expect(() => rank('nope', [hold('flat')])).toThrow('Unknown category')
  })

  it('breaks ties by benefit, then catalogue order', () => {
    const cards = [hold('covered'), hold('flat')]
    expect(rank('trips', cards)[0]).toMatchObject({
      cardId: 'covered',
      benefitIds: ['covered-trip'],
    })
    expect(rank('other', cards)[0].cardId).toBe('flat')
  })

  it('breaks ties in favour of the uncapped card', () => {
    const cards = [hold('points'), hold('covered')]
    const [first, second] = rank('food', cards, { pointValues: { 'membership-rewards': 0.5 } })
    expect(first.centsPerDollar).toBe(second.centsPerDollar)
    expect(first.cardId).toBe('covered')
  })
})

describe('caps', () => {
  it('uses the next best rate once the cap is reached, until the period ends', () => {
    const completions = [done('points', 'points-food-cap', 'cap_reached', '2028')]
    const rewardOn = (date: string) => rank('food', [hold('points')], { completions, date })[0].reward.id
    expect(rewardOn('2028-12-31')).toBe('points-base')
    expect(rewardOn('2029-01-01')).toBe('points-food')
  })

  it('does not suggest activating a capped reward', () => {
    const completions = [done('rotating', 'rotating-cap', 'cap_reached', '2028-Q1')]
    expect(kinds(rank('food', [hold('rotating')], { completions })[0])).toEqual([])
  })
})

describe('activation', () => {
  const activated = [done('rotating', 'rotating-q1', 'activated', '2028-Q1')]

  it('uses the base rate and hints until activated', () => {
    const [result] = rank('food', [hold('rotating')])
    expect(result.reward.id).toBe('rotating-base')
    expect(result.hints).toEqual([
      { kind: 'activate', rewardId: 'rotating-q1', centsPerDollar: 7 },
    ])
  })

  it('uses the reward only between its dates', () => {
    const rewardOn = (date: string) =>
      rank('food', [hold('rotating')], { completions: activated, date })[0].reward.id
    expect(rewardOn('2027-12-31')).toBe('rotating-base')
    expect(rewardOn('2028-01-01')).toBe('rotating-q1')
    expect(rewardOn('2028-03-31')).toBe('rotating-q1')
    expect(rewardOn('2028-04-01')).toBe('rotating-base')
  })

  it('ignores an activation from another quarter', () => {
    const completions = [done('rotating', 'rotating-q1', 'activated', '2027-Q4')]
    expect(rank('food', [hold('rotating')], { completions })[0].reward.id).toBe('rotating-base')
  })
})

describe('conditions', () => {
  const member = (conditions?: Record<string, boolean>) =>
    rank('shop', [hold('member', { conditions })])[0]

  it('uses the member rate for yes', () => {
    expect(member({ is_member: true })).toMatchObject({ centsPerDollar: 8, hints: [] })
  })

  it('uses the non-member rate for no, without asking again', () => {
    expect(member({ is_member: false })).toMatchObject({ centsPerDollar: 5, hints: [] })
  })

  it('treats unanswered as no and asks', () => {
    expect(member()).toMatchObject({
      centsPerDollar: 5,
      hints: [{ kind: 'answer-condition', conditionId: 'is_member', centsPerDollar: 8 }],
    })
  })

  it('does not ask where the answer changes nothing', () => {
    expect(rank('food', [hold('member')])[0].hints).toEqual([])
  })
})

describe('point values', () => {
  it('counts a point as 1 cent by default', () => {
    expect(rank('food', [hold('points')])[0].centsPerDollar).toBe(4)
  })

  it('uses a given value, and leaves cash alone', () => {
    const pointValues = { 'membership-rewards': 0.4 }
    const result = rank('food', [hold('points'), hold('flat')], { pointValues })
    expect(result.map((r) => [r.cardId, r.centsPerDollar])).toEqual([
      ['flat', 2],
      ['points', 1.6],
    ])
  })
})

describe('abroad', () => {
  it('subtracts the foreign fee, below zero if need be', () => {
    const [first, second] = rank('other', [hold('flat'), hold('covered')], { abroad: true })
    expect(first).toMatchObject({ cardId: 'covered', centsPerDollar: 2, foreignFeePercent: 0 })
    expect(second).toMatchObject({ cardId: 'flat', centsPerDollar: -1, foreignFeePercent: 3 })
  })

  it('does not charge the fee at home', () => {
    expect(rank('other', [hold('flat')])[0]).toMatchObject({
      centsPerDollar: 2,
      foreignFeePercent: null,
    })
  })

  it('skips US-only rates and credits', () => {
    const [result] = rank('food', [hold('points')], { abroad: true })
    expect(result.reward.id).toBe('points-base')
    expect(result.hints).toEqual([])
  })

  it('puts a card with an unconfirmed fee last and says so', () => {
    const completions = [done('rotating', 'rotating-q1', 'activated', '2028-Q1')]
    const result = rank('food', [hold('rotating'), hold('flat')], { abroad: true, completions })
    expect(result.map((r) => r.cardId)).toEqual(['flat', 'rotating'])
    expect(kinds(result[1])).toContain('foreign-fee-unknown')
  })
})

describe('other hints', () => {
  it('mentions a better portal rate without ranking by it', () => {
    const [result] = rank('trips', [hold('points')])
    expect(result.reward.id).toBe('points-base')
    expect(result.hints).toEqual([
      { kind: 'portal', rewardId: 'points-trips-portal', centsPerDollar: 6 },
    ])
  })

  it('mentions a credit until it is used', () => {
    expect(kinds(rank('food', [hold('points')])[0])).toEqual(['unused-credit'])
    const completions = [done('points', 'monthly-credit', 'used', '2028-02')]
    expect(kinds(rank('food', [hold('points')], { completions })[0])).toEqual([])
  })
})
