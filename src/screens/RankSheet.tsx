import { catalogue } from '../catalogue/index.ts'
import type { Catalogue } from '../catalogue/schema.ts'
import type { RankedCard } from '../engine/rank.ts'
import type { UserCard } from '../engine/user.ts'
import { cardStyle } from '../ui/cardColors.ts'
import { notesFor, rateOf } from '../ui/copy.ts'
import { Sheet } from '../ui/Sheet.tsx'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  category: Catalogue['categories'][number]
  ranked: RankedCard[]
  held: UserCard[]
}

export function RankSheet({ open, onClose, title, category, ranked, held }: Props) {
  const name = (cardId: string) => catalogue.cards.find((c) => c.id === cardId)?.shortName
  const refused = held.filter((h) => name(h.cardId) && !ranked.some((r) => r.cardId === h.cardId))

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <ol className="ranking">
        {ranked.map((r) => {
          const rate = rateOf(r.reward)
          return (
            <li key={r.userCardId} style={cardStyle(r.cardId)}>
              <p className="ranking-name">{name(r.cardId)}</p>
              <p className="ranking-rate">
                {rate.value} <small>{rate.unit}</small>
              </p>
              {notesFor(r, catalogue).map((n) => (
                <p key={n} className="ranking-note">
                  {n}
                </p>
              ))}
            </li>
          )
        })}
      </ol>
      {refused.length > 0 && category.acceptedNetworks && (
        <p className="sheet-note">
          Not accepted here: {refused.map((h) => name(h.cardId)).join(', ')}.
        </p>
      )}
      <p className="sheet-note">Ranked by value, counting each point as 1¢.</p>
    </Sheet>
  )
}
