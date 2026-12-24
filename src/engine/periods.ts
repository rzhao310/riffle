import type { Credit } from '../catalogue/schema.ts'

/** A calendar date as YYYY-MM-DD. These sort and compare correctly as text. */
export type IsoDate = string

export interface Period {
  key: string
  start: IsoDate | null
  /** Last day of the period, inclusive. Null when it never ends. */
  end: IsoDate | null
}

const pad = (n: number) => String(n).padStart(2, '0')
const firstOf = (year: number, month: number): IsoDate => `${year}-${pad(month)}-01`
const lastOf = (year: number, month: number): IsoDate =>
  `${year}-${pad(month)}-${pad(new Date(Date.UTC(year, month, 0)).getUTCDate())}`

/** The calendar date in a time zone at a given moment. */
export function todayIn(timeZone: string, now: Date): IsoDate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

/**
 * The credit window containing a date. Returns null for an anniversary period
 * when the anniversary month isn't known.
 */
export function periodFor(
  cadence: Credit['cadence'],
  date: IsoDate,
  anniversaryMonth?: number | null,
): Period | null {
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(5, 7))
  const span = (key: string, from: number, to: number): Period => ({
    key,
    start: firstOf(year, from),
    end: lastOf(year, to),
  })

  switch (cadence) {
    case 'monthly':
      return span(`${year}-${pad(month)}`, month, month)
    case 'quarterly': {
      const q = Math.ceil(month / 3)
      return span(`${year}-Q${q}`, q * 3 - 2, q * 3)
    }
    case 'semiannual':
      return month <= 6 ? span(`${year}-H1`, 1, 6) : span(`${year}-H2`, 7, 12)
    case 'annual':
      return span(`${year}`, 1, 12)
    case 'anniversary': {
      if (!anniversaryMonth) return null
      const startYear = month >= anniversaryMonth ? year : year - 1
      return {
        key: `anniv-${startYear}`,
        start: firstOf(startYear, anniversaryMonth),
        end:
          anniversaryMonth === 1
            ? lastOf(startYear, 12)
            : lastOf(startYear + 1, anniversaryMonth - 1),
      }
    }
    case 'once':
      return { key: 'once', start: null, end: null }
  }
}
