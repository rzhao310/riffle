import { z } from 'zod'

const isoDate = z.iso.date()
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const conditionId = z.string().regex(/^[a-z0-9]+(_[a-z0-9]+)*$/)

export const sourceSchema = z.strictObject({
  url: z.url({ protocol: /^https$/ }),
  checkedOn: isoDate,
})

const feeSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    id,
    kind: z.literal('annual'),
    amountCents: z.int().nonnegative(),
    source: sourceSchema,
  }),
  z.strictObject({
    id,
    kind: z.literal('foreign'),
    percent: z.number().nonnegative(),
    source: sourceSchema,
  }),
])

export const networkSchema = z.enum(['amex', 'visa', 'mastercard', 'discover'])
export const currencySchema = z.enum(['cash', 'membership-rewards', 'ultimate-rewards'])

const rewardSchema = z.strictObject({
  id,
  /** Purchase types, or "*" for the card's base rate on everything. */
  categories: z.array(z.union([id, z.literal('*')])).min(1),
  /** Points or percent back per dollar. */
  rate: z.number().positive(),
  currency: currencySchema,
  /** "portal" means booked through the issuer's travel site. */
  channel: z.enum(['any', 'direct', 'portal']),
  exclusions: z.array(z.string().min(1)),
  usOnly: z.boolean().optional(),
  /** Rewards with the same group share one spending cap. */
  cap: z
    .strictObject({
      amountCents: z.int().positive(),
      period: z.enum(['quarterly', 'annual']),
      group: id,
    })
    .optional(),
  /** Without opensOn, activation is treated as open from validFrom. */
  activation: z
    .strictObject({
      opensOn: isoDate.optional(),
      deadline: isoDate,
      source: sourceSchema.optional(),
    })
    .optional(),
  when: z.record(conditionId, z.boolean()).optional(),
  validFrom: isoDate.optional(),
  validUntil: isoDate.optional(),
  source: sourceSchema,
})

const creditSchema = z.strictObject({
  id,
  title: z.string().min(1),
  /** Missing when the benefit has no cash amount, such as a subscription. */
  amountCents: z.int().positive().optional(),
  cadence: z.enum(['monthly', 'quarterly', 'semiannual', 'annual', 'anniversary', 'once']),
  requiresEnrollment: z.boolean(),
  categories: z.array(id),
  howTo: z.string().min(1),
  usOnly: z.boolean().optional(),
  validFrom: isoDate.optional(),
  validUntil: isoDate.optional(),
  source: sourceSchema,
})

const cardSchema = z.strictObject({
  id,
  issuer: z.string().min(1),
  name: z.string().min(1),
  /** What people call it. Shown large, so keep it to two short words. */
  shortName: z.string().min(1).max(20),
  network: networkSchema,
  /** A fee we couldn't confirm is left out, not guessed. */
  fees: z.array(feeSchema),
  conditions: z.array(
    z.strictObject({
      id: conditionId,
      /** Reads after "With" or "Without". */
      label: z.string().min(1),
      question: z.string().min(1),
      source: sourceSchema,
    }),
  ),
  rewards: z.array(rewardSchema).min(1),
  credits: z.array(creditSchema),
  benefits: z.array(
    z.strictObject({
      id,
      kind: z.enum(['rental-coverage', 'trip-protection']),
      categories: z.array(id).min(1),
      summary: z.string().min(1),
      source: sourceSchema,
    }),
  ),
})

const categorySchema = z.strictObject({
  id,
  label: z.string().min(1),
  acceptedNetworks: z
    .strictObject({ networks: z.array(networkSchema).min(1), source: sourceSchema })
    .optional(),
})

export const catalogueSchema = z.strictObject({
  cards: z.array(cardSchema).min(1),
  categories: z.array(categorySchema).min(1),
})

export type Source = z.infer<typeof sourceSchema>
export type Currency = z.infer<typeof currencySchema>
export type Reward = z.infer<typeof rewardSchema>
export type Credit = z.infer<typeof creditSchema>
export type Card = z.infer<typeof cardSchema>
export type Catalogue = z.infer<typeof catalogueSchema>
