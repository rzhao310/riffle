import type { Card, Catalogue, Reward } from '../catalogue/schema.ts'
import type { Completion, UserCard } from './user.ts'

// Made-up cards. Real terms belong only in cards.json.
const source = { url: 'https://www.chase.com/example', checkedOn: '2028-01-01' }

const reward = (id: string, rate: number, extra: Partial<Reward> = {}): Reward => ({
  id,
  categories: ['*'],
  rate,
  currency: 'cash',
  channel: 'any',
  exclusions: [],
  source,
  ...extra,
})

const card = (id: string, rewards: Reward[], extra: Partial<Card> = {}): Card => ({
  id,
  issuer: 'Chase',
  name: id,
  shortName: id,
  network: 'visa',
  fees: [{ id: `${id}-foreign`, kind: 'foreign', percent: 0, source }],
  conditions: [],
  rewards,
  credits: [],
  benefits: [],
  ...extra,
})

export const testCatalogue: Catalogue = {
  categories: [
    { id: 'food', label: 'Food' },
    { id: 'trips', label: 'Trips' },
    { id: 'shop', label: 'Shop' },
    { id: 'visa-only', label: 'Visa only', acceptedNetworks: { networks: ['visa'], source } },
    { id: 'other', label: 'Other' },
  ],
  cards: [
    card('flat', [reward('flat-base', 2)], {
      fees: [{ id: 'flat-foreign', kind: 'foreign', percent: 3, source }],
    }),
    card(
      'points',
      [
        reward('points-food', 4, {
          categories: ['food'],
          currency: 'membership-rewards',
          usOnly: true,
          cap: { amountCents: 100_000, period: 'annual', group: 'points-food-cap' },
        }),
        reward('points-trips-portal', 6, {
          categories: ['trips'],
          currency: 'membership-rewards',
          channel: 'portal',
        }),
        reward('points-base', 1, { currency: 'membership-rewards' }),
      ],
      {
        network: 'amex',
        credits: [
          {
            id: 'monthly-credit',
            title: 'Monthly',
            amountCents: 1000,
            cadence: 'monthly',
            requiresEnrollment: true,
            categories: ['food'],
            howTo: 'Use it',
            usOnly: true,
            source,
          },
          {
            id: 'anniversary-credit',
            title: 'Anniversary',
            amountCents: 5000,
            cadence: 'anniversary',
            requiresEnrollment: false,
            categories: [],
            howTo: 'Use it',
            source,
          },
          {
            id: 'one-off',
            title: 'One-off',
            cadence: 'once',
            requiresEnrollment: false,
            categories: [],
            howTo: 'Use it',
            validUntil: '2028-02-10',
            source,
          },
        ],
      },
    ),
    card(
      'rotating',
      [
        reward('rotating-q1', 7, {
          categories: ['food'],
          cap: { amountCents: 50_000, period: 'quarterly', group: 'rotating-cap' },
          activation: { opensOn: '2027-12-01', deadline: '2028-03-31' },
          validFrom: '2028-01-01',
          validUntil: '2028-03-31',
        }),
        reward('rotating-base', 1),
      ],
      { network: 'discover', fees: [] },
    ),
    card(
      'member',
      [
        reward('member-shop-yes', 8, { categories: ['shop'], when: { is_member: true } }),
        reward('member-shop-no', 5, { categories: ['shop'], when: { is_member: false } }),
        reward('member-base', 1),
      ],
      { conditions: [{ id: 'is_member', label: 'membership', question: 'Are you a member?', source }] },
    ),
    card('covered', [reward('covered-base', 2)], {
      benefits: [
        {
          id: 'covered-trip',
          kind: 'trip-protection',
          categories: ['trips'],
          summary: 'Cover',
          source,
        },
      ],
    }),
  ],
}

export const hold = (cardId: string, extra: Partial<UserCard> = {}): UserCard => ({
  id: `my-${cardId}`,
  cardId,
  ...extra,
})

export const done = (
  cardId: string,
  itemId: string,
  kind: Completion['kind'],
  periodKey: string,
): Completion => ({ userCardId: `my-${cardId}`, itemId, kind, periodKey })
