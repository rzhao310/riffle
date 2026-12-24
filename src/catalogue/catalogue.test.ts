import { describe, expect, it } from 'vitest'
import cards from '../../cards.json'
import categories from '../../categories.json'
import { testCatalogue } from '../engine/fixtures.ts'
import { listItems } from '../engine/items.ts'
import { rankCards } from '../engine/rank.ts'
import { catalogue } from './index.ts'
import type { Catalogue } from './schema.ts'
import { findProblems, isOfficialUrl, parseCatalogue, sourcedTerms } from './validate.ts'

// These tests check structure. They never repeat a real term.
describe('cards.json', () => {
  it('has every launch card', () => {
    expect(catalogue.cards.map((c) => c.id)).toEqual([
      'amex-gold',
      'chase-sapphire-preferred',
      'chase-freedom-unlimited',
      'discover-it-cash-back',
      'prime-visa',
    ])
  })

  it('has an official source and a checked date on every term', () => {
    for (const card of catalogue.cards) {
      for (const { id, source } of sourcedTerms(card)) {
        expect(isOfficialUrl(source.url, card.issuer), id).toBe(true)
        expect(source.checkedOn, id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      }
    }
  })

  const all = catalogue.cards.map((c) => ({ id: c.id, cardId: c.id }))

  it.each(catalogue.categories.map((c) => c.id))('answers %s at home and abroad', (id) => {
    for (const abroad of [false, true]) {
      const ranked = rankCards(id, all, [], '2026-12-24', catalogue, { abroad })
      expect(ranked.length).toBeGreaterThan(0)
      expect(ranked.every((r) => Number.isFinite(r.centsPerDollar))).toBe(true)
    }
  })

  it('gives Prime Visa a better Amazon rate with Prime than without', () => {
    const value = (conditions?: Record<string, boolean>) =>
      rankCards(
        'amazon',
        [{ id: 'p', cardId: 'prime-visa', conditions }],
        [],
        '2026-12-24',
        catalogue,
      )[0].centsPerDollar
    expect(value({ prime_member: true })).toBeGreaterThan(value({ prime_member: false }))
    expect(value()).toBe(value({ prime_member: false }))
  })

  it('asks about Prime when only the portal rate would change', () => {
    const hints = (conditions?: Record<string, boolean>) =>
      rankCards(
        'hotels',
        [{ id: 'p', cardId: 'prime-visa', conditions }],
        [],
        '2026-12-24',
        catalogue,
      )[0].hints.map((h) => h.kind)
    expect(hints()).toEqual(['portal', 'answer-condition'])
    expect(hints({ prime_member: false })).toEqual(['portal'])
  })

  it('lists overlapping rotating activations separately', () => {
    const items = listItems([{ id: 'd', cardId: 'discover-it-cash-back' }], [], '2026-12-24', catalogue)
    expect(items.map((i) => i.periodKey)).toEqual(['2026-Q4', '2027-Q1'])
  })
})

describe('validation', () => {
  const broken = (change: (c: Catalogue) => void) => {
    const copy = structuredClone(testCatalogue)
    change(copy)
    return findProblems(copy).join('\n')
  }

  it('accepts the test catalogue', () => {
    expect(findProblems(testCatalogue)).toEqual([])
  })

  it.each<[string, (c: Catalogue) => void]>([
    ['duplicate id', (c) => (c.cards[1].rewards[0].id = 'flat-base')],
    ['not an official', (c) => (c.cards[0].rewards[0].source.url = 'https://chase.com.example.org/')],
    ['no base reward', (c) => (c.cards[0].rewards[0].categories = ['food'])],
    ['unknown category', (c) => (c.cards[1].rewards[0].categories = ['nope'])],
    ['unknown condition', (c) => (c.cards[0].rewards[0].when = { nope: true })],
    ['validFrom is after', (c) => (c.cards[2].rewards[0].validFrom = '2029-01-01')],
    ['needs validFrom', (c) => delete c.cards[2].rewards[0].validFrom],
    ['out of order', (c) => (c.cards[2].rewards[0].activation!.deadline = '2028-04-01')],
    ['more than one foreign', (c) => c.cards[0].fees.push({ ...c.cards[0].fees[0], id: 'x' })],
  ])('reports "%s"', (message, change) => {
    expect(broken(change)).toContain(message)
  })

  it('rejects a term without a source or checked date', () => {
    for (const path of ['source', 'checkedOn'] as const) {
      const copy = structuredClone(cards) as { cards: { rewards: Record<string, unknown>[] }[] }
      const reward = copy.cards[0].rewards[0]
      if (path === 'source') delete reward.source
      else reward.source = { url: 'https://www.americanexpress.com/' }
      expect(() => parseCatalogue(copy, categories)).toThrow()
    }
  })
})
