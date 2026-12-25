import { describe, expect, it } from 'vitest'
import { creditRows, daysUntil, nextDeadline, type MutedItem } from './credits.ts'
import { done, hold, testCatalogue } from './fixtures.ts'
import type { Completion } from './user.ts'

const DATE = '2028-02-05'
const cards = [hold('points', { anniversaryMonth: 3 }), hold('rotating')]
const rows = (completions: Completion[] = [], muted: MutedItem[] = []) =>
  creditRows(cards, completions, muted, DATE, testCatalogue)
const row = (id: string, ...args: Parameters<typeof rows>) =>
  rows(...args).find((r) => r.itemId === id)!

describe('creditRows', () => {
  it('has one row per credit or activation', () => {
    expect(rows().map((r) => r.itemId)).toEqual([
      'one-off',
      'monthly-credit',
      'anniversary-credit',
      'rotating-q1',
    ])
  })

  it('keeps done rows, for this period only', () => {
    expect(row('monthly-credit', [done('points', 'monthly-credit', 'used', '2028-02')]).done).toBe(true)
    expect(row('monthly-credit', [done('points', 'monthly-credit', 'used', '2028-01')]).done).toBe(false)
    expect(row('rotating-q1', [done('rotating', 'rotating-q1', 'activated', '2028-Q1')]).done).toBe(true)
  })

  it('asks for enrollment until enrolled or used', () => {
    expect(row('monthly-credit').needsEnrollment).toBe(true)
    expect(row('one-off').needsEnrollment).toBe(false)
    for (const c of [
      done('points', 'monthly-credit', 'enrolled', 'once'),
      done('points', 'monthly-credit', 'used', '2028-02'),
    ]) {
      expect(row('monthly-credit', [c]).needsEnrollment).toBe(false)
    }
  })
})

describe('nextDeadline', () => {
  it('sums only the soonest open deadline', () => {
    expect(nextDeadline(rows(), DATE)).toEqual({ days: 5, amountCents: 0, count: 1, cardId: 'points' })
    const oneOffDone = [done('points', 'one-off', 'used', 'once')]
    expect(nextDeadline(rows(oneOffDone), DATE)).toMatchObject({ days: 24, amountCents: 6000, count: 2 })
  })

  it('skips hidden rows and is null when nothing is left', () => {
    const muted = rows().map((r) => ({ userCardId: r.userCardId, itemId: r.itemId }))
    expect(nextDeadline(rows([], muted.slice(0, 1)), DATE)?.days).toBe(24)
    expect(nextDeadline(rows([], muted), DATE)).toBeNull()
  })
})

it('counts days across a leap day and a year end', () => {
  expect(daysUntil('2028-02-28', '2028-03-01')).toBe(2)
  expect(daysUntil('2026-12-31', '2027-01-01')).toBe(1)
  expect(daysUntil('2027-03-13', '2027-03-15')).toBe(2)
})
