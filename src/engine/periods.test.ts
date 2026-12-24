import { describe, expect, it } from 'vitest'
import { periodFor, todayIn } from './periods.ts'

describe('periodFor', () => {
  it.each([
    ['2027-03-31', '2027-Q1', '2027-01-01', '2027-03-31'],
    ['2027-04-01', '2027-Q2', '2027-04-01', '2027-06-30'],
    ['2027-06-30', '2027-Q2', '2027-04-01', '2027-06-30'],
    ['2027-07-01', '2027-Q3', '2027-07-01', '2027-09-30'],
    ['2027-09-30', '2027-Q3', '2027-07-01', '2027-09-30'],
    ['2027-10-01', '2027-Q4', '2027-10-01', '2027-12-31'],
    ['2027-12-31', '2027-Q4', '2027-10-01', '2027-12-31'],
    ['2028-01-01', '2028-Q1', '2028-01-01', '2028-03-31'],
  ])('puts %s in quarter %s', (date, key, start, end) => {
    expect(periodFor('quarterly', date)).toEqual({ key, start, end })
  })

  it.each([
    ['2028-02-10', '2028-02-29'],
    ['2028-02-29', '2028-02-29'],
    ['2027-02-10', '2027-02-28'],
    ['2100-02-10', '2100-02-28'],
    ['2000-02-10', '2000-02-29'],
  ])('ends February for %s on %s', (date, end) => {
    expect(periodFor('monthly', date)?.end).toBe(end)
  })

  it('splits the year in half at the end of June', () => {
    expect(periodFor('semiannual', '2027-06-30')).toMatchObject({ key: '2027-H1', end: '2027-06-30' })
    expect(periodFor('semiannual', '2027-07-01')).toMatchObject({ key: '2027-H2', end: '2027-12-31' })
  })

  it('covers the calendar year for annual', () => {
    expect(periodFor('annual', '2027-05-05')).toEqual({
      key: '2027',
      start: '2027-01-01',
      end: '2027-12-31',
    })
  })

  it('resets anniversary periods on the 1st of the anniversary month', () => {
    expect(periodFor('anniversary', '2028-02-29', 3)).toEqual({
      key: 'anniv-2027',
      start: '2027-03-01',
      end: '2028-02-29',
    })
    expect(periodFor('anniversary', '2028-03-01', 3)?.key).toBe('anniv-2028')
    expect(periodFor('anniversary', '2028-01-01', 1)).toEqual({
      key: 'anniv-2028',
      start: '2028-01-01',
      end: '2028-12-31',
    })
  })

  it('has no anniversary period without a month', () => {
    expect(periodFor('anniversary', '2028-01-01')).toBeNull()
  })

  it('never ends a one-off', () => {
    expect(periodFor('once', '2028-01-01')).toEqual({ key: 'once', start: null, end: null })
  })
})

describe('todayIn', () => {
  it('gives each time zone its own date at a year end', () => {
    const now = new Date('2028-01-01T05:30:00Z')
    expect(todayIn('America/New_York', now)).toBe('2028-01-01')
    expect(todayIn('America/Los_Angeles', now)).toBe('2027-12-31')
    expect(todayIn('Pacific/Honolulu', now)).toBe('2027-12-31')
  })

  it('handles leap day and midnight', () => {
    expect(todayIn('America/New_York', new Date('2028-03-01T04:59:59Z'))).toBe('2028-02-29')
    expect(todayIn('America/New_York', new Date('2028-03-01T05:00:00Z'))).toBe('2028-03-01')
  })

  it('handles daylight saving changes', () => {
    // 2027-03-14 clocks go forward; 2027-11-07 they go back.
    expect(todayIn('America/New_York', new Date('2027-03-15T03:59:00Z'))).toBe('2027-03-14')
    expect(todayIn('America/New_York', new Date('2027-11-08T04:59:00Z'))).toBe('2027-11-07')
  })
})
