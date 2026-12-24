import { catalogueSchema, type Card, type Catalogue, type Source } from './schema.ts'

/** Official domains per issuer. Discover is a division of Capital One. */
const ISSUER_DOMAINS: Record<string, string[]> = {
  'American Express': ['americanexpress.com'],
  Chase: ['chase.com'],
  Discover: ['discover.com', 'capitalone.com'],
}

export interface SourcedTerm {
  id: string
  source: Source
}

export function isOfficialUrl(url: string, issuer: string): boolean {
  const host = new URL(url).hostname
  return (ISSUER_DOMAINS[issuer] ?? []).some((d) => host === d || host.endsWith(`.${d}`))
}

export function sourcedTerms(card: Card): SourcedTerm[] {
  return [
    ...card.fees,
    ...card.conditions,
    ...card.rewards,
    ...card.credits,
    ...card.benefits,
    ...card.rewards.flatMap((r) =>
      r.activation?.source ? [{ id: `${r.id} (activation)`, source: r.activation.source }] : [],
    ),
  ]
}

/** Checks the schema can't express. Returns one message per problem. */
export function findProblems(catalogue: Catalogue): string[] {
  const problems: string[] = []
  const seen = new Set<string>()
  const unique = (id: string) => {
    if (seen.has(id)) problems.push(`${id}: duplicate id`)
    seen.add(id)
  }

  const categoryIds = new Set(catalogue.categories.map((c) => c.id))
  if (categoryIds.size !== catalogue.categories.length) problems.push('duplicate category id')

  for (const card of catalogue.cards) {
    unique(card.id)
    for (const t of [...card.fees, ...card.rewards, ...card.credits, ...card.benefits]) unique(t.id)
    const conditionIds = new Set(card.conditions.map((c) => c.id))

    for (const term of sourcedTerms(card)) {
      if (!isOfficialUrl(term.source.url, card.issuer)) {
        problems.push(`${term.id}: source is not an official ${card.issuer} page`)
      }
    }
    for (const kind of ['annual', 'foreign']) {
      if (card.fees.filter((f) => f.kind === kind).length > 1) {
        problems.push(`${card.id}: more than one ${kind} fee`)
      }
    }
    if (!card.rewards.some((r) => r.categories.includes('*') && !r.when && !r.activation)) {
      problems.push(`${card.id}: no base reward`)
    }

    for (const term of [...card.rewards, ...card.credits, ...card.benefits]) {
      for (const c of term.categories) {
        if (c !== '*' && !categoryIds.has(c)) problems.push(`${term.id}: unknown category ${c}`)
      }
    }
    for (const term of [...card.rewards, ...card.credits]) {
      if (term.validFrom && term.validUntil && term.validFrom > term.validUntil) {
        problems.push(`${term.id}: validFrom is after validUntil`)
      }
    }
    for (const r of card.rewards) {
      for (const c of Object.keys(r.when ?? {})) {
        if (!conditionIds.has(c)) problems.push(`${r.id}: unknown condition ${c}`)
      }
      if (!r.activation) continue
      if (!r.validFrom || !r.validUntil) {
        problems.push(`${r.id}: a reward with activation needs validFrom and validUntil`)
      } else if (
        (r.activation.opensOn ?? r.validFrom) > r.activation.deadline ||
        r.activation.deadline > r.validUntil
      ) {
        problems.push(`${r.id}: activation window is out of order`)
      }
    }
  }
  return problems
}

export function parseCatalogue(cards: unknown, categories: unknown): Catalogue {
  const catalogue = catalogueSchema.parse({
    ...(cards as object),
    ...(categories as object),
  })
  const problems = findProblems(catalogue)
  if (problems.length) throw new Error(`Invalid catalogue:\n${problems.join('\n')}`)
  return catalogue
}
