import { useState } from 'react'
import { catalogue } from '../src/catalogue/index.ts'
import { todayIn } from '../src/engine/periods.ts'
import { rankCards } from '../src/engine/rank.ts'
import type { UserCard } from '../src/engine/user.ts'
import { announcement } from '../src/ui/copy.ts'

/** Sample user: holds every card, has Prime, has ticked nothing off yet. */
const sampleCards: UserCard[] = catalogue.cards.map((card) => ({
  id: card.id,
  cardId: card.id,
  conditions: Object.fromEntries(card.conditions.map((c) => [c.id, true])),
}))

const date = todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone, new Date())
export const categories = catalogue.categories
export const cardOf = (id: string) => catalogue.cards.find((c) => c.id === id)!
export const answerFor = (categoryId: string, abroad: boolean) =>
  rankCards(categoryId, sampleCards, [], date, catalogue, { abroad })
export { catalogue }

const KEY = 'riffle-prototype-category'
const remembered = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function usePick() {
  const [categoryId, setCategoryId] = useState(
    () => categories.find((c) => c.id === remembered())?.id ?? categories[0].id,
  )
  const [abroad, setAbroad] = useState(false)
  const [spoken, setSpoken] = useState('')
  const category = categories.find((c) => c.id === categoryId)!
  const ranked = answerFor(categoryId, abroad)

  const announce = (id = categoryId, isAbroad = abroad) => {
    const label = categories.find((c) => c.id === id)!.label
    setSpoken(announcement(isAbroad ? `${label}, abroad` : label, answerFor(id, isAbroad), catalogue))
    try {
      localStorage.setItem(KEY, id)
    } catch {
      // Private browsing: just don't remember it.
    }
  }

  return {
    category,
    ranked,
    abroad,
    spoken,
    announce,
    /** Moves without announcing, for use while a drag is still going. */
    preview: setCategoryId,
    choose: (id: string) => {
      setCategoryId(id)
      announce(id)
    },
    toggleAbroad: () => {
      setAbroad(!abroad)
      announce(categoryId, !abroad)
    },
  }
}

export const prefersReducedMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches
