// Fails if the catalogue is invalid. Warns about terms not checked recently.
import { readFileSync } from 'node:fs'
import { parseCatalogue, sourcedTerms } from '../src/catalogue/validate.ts'

const MAX_AGE_DAYS = 90
const read = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'))

const catalogue = parseCatalogue(read('cards.json'), read('categories.json'))
const terms = [
  ...catalogue.cards.flatMap(sourcedTerms),
  ...catalogue.categories.flatMap((c) =>
    c.acceptedNetworks ? [{ id: `category ${c.id}`, source: c.acceptedNetworks.source }] : [],
  ),
]
const ageInDays = (date: string) => (Date.now() - Date.parse(date)) / 86_400_000
// One day of slack: the date may be written in a time zone ahead of UTC.
const future = terms.filter((t) => ageInDays(t.source.checkedOn) < -1)
const stale = terms.filter((t) => ageInDays(t.source.checkedOn) > MAX_AGE_DAYS)

for (const t of stale) {
  console.log(`::warning file=cards.json::${t.id} was last checked on ${t.source.checkedOn}`)
}
for (const t of future) {
  console.log(`::error file=cards.json::${t.id} has a checked date in the future`)
}
console.log(`${terms.length} sourced terms, ${stale.length} older than ${MAX_AGE_DAYS} days`)
if (future.length) process.exitCode = 1
