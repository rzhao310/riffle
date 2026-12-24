import cards from '../../cards.json'
import categories from '../../categories.json'
import { parseCatalogue } from './validate.ts'

export const catalogue = parseCatalogue(cards, categories)
