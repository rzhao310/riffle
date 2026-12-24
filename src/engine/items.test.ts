import { describe, expect, it } from 'vitest'
import { done, hold, testCatalogue } from './fixtures.ts'
import { listItems } from './items.ts'
import type { Completion, UserCard } from './user.ts'

const list = (cards: UserCard[], date: string, completions: Completion[] = []) =>
  listItems(cards, completions, date, testCatalogue)
const ids = (items: ReturnType<typeof list>) => items.map((i) => `${i.kind}:${i.itemId}`)

describe('listItems: credits', () => {
  const points = [hold('points', { anniversaryMonth: 3 })]

  it('sorts by the soonest deadline', () => {
    const items = list(points, '2028-02-05')
    expect(items.map((i) => [i.itemId, i.deadline])).toEqual([
      ['one-off', '2028-02-10'],
      ['monthly-credit', '2028-02-29'],
      ['monthly-credit', '2028-02-29'],
      ['anniversary-credit', '2028-02-29'],
    ])
  })

  it('drops a used credit, then reopens it in the next period', () => {
    const used = [done('points', 'monthly-credit', 'used', '2028-02')]
    expect(ids(list(points, '2028-02-29', used))).not.toContain('credit:monthly-credit')
    expect(ids(list(points, '2028-03-01', used))).toContain('credit:monthly-credit')
  })

  it('asks for enrollment once', () => {
    expect(ids(list(points, '2028-02-05'))).toContain('enrollment:monthly-credit')
    const enrolled = [done('points', 'monthly-credit', 'enrolled', 'once')]
    const items = ids(list(points, '2028-03-05', enrolled))
    expect(items).toContain('credit:monthly-credit')
    expect(items).not.toContain('enrollment:monthly-credit')
  })

  it('keeps a one-off through its last day and no longer', () => {
    expect(ids(list(points, '2028-02-10'))).toContain('credit:one-off')
    expect(ids(list(points, '2028-02-11'))).not.toContain('credit:one-off')
  })

  it('lists an anniversary credit last when the month is missing', () => {
    expect(list([hold('points')], '2028-02-05').at(-1)).toMatchObject({
      itemId: 'anniversary-credit',
      periodKey: null,
      deadline: null,
      needsAnniversaryMonth: true,
    })
  })
})

describe('listItems: activations', () => {
  const rotating = [hold('rotating')]

  it('opens before the reward starts, under the period the reward covers', () => {
    expect(list(rotating, '2027-11-30')).toEqual([])
    expect(list(rotating, '2027-12-01')).toMatchObject([
      { kind: 'activation', itemId: 'rotating-q1', periodKey: '2028-Q1', deadline: '2028-03-31' },
    ])
  })

  it('closes after the deadline', () => {
    expect(list(rotating, '2028-03-31')).toHaveLength(1)
    expect(list(rotating, '2028-04-01')).toEqual([])
  })

  it('goes away once activated, even early', () => {
    const activated = [done('rotating', 'rotating-q1', 'activated', '2028-Q1')]
    expect(list(rotating, '2027-12-15', activated)).toEqual([])
  })
})

it('ignores cards the catalogue does not have', () => {
  expect(list([hold('gone')], '2028-02-05')).toEqual([])
})
