import { catalogue } from '../catalogue/index.ts'
import { update, useStore } from '../store/index.ts'
import { addCard } from '../store/state.ts'
import { cardColor, cardStyle } from '../ui/cardColors.ts'
import { feeText } from '../ui/copy.ts'
import { go, useThemeColor } from '../ui/hooks.ts'

export function Cards() {
  const { cards } = useStore()
  const held = catalogue.cards.filter((c) => cards.some((h) => h.cardId === c.id))
  const others = catalogue.cards.filter((c) => !held.includes(c))
  useThemeColor('light-dark(#ffffff, #0b0c0e)')

  const add = (cardId: string) => {
    update((s) => addCard(s, cardId))
    go(`cards/${cardId}`)
  }

  return (
    <main className="screen">
      <div className="plain-top">
        <h1>Your cards</h1>
        <a className="outline" href="#/settings">
          Settings
        </a>
      </div>
      <div className="scroll bands-scroll">
        <ul className="bands">
          {held.map((c) => (
            <li key={c.id}>
              <a href={`#/cards/${c.id}`} style={{ ...cardStyle(c.id), background: cardColor(c.id).fill }}>
                <span className="band-name">{c.shortName}</span>
                <span>{feeText(c)[0]}</span>
              </a>
            </li>
          ))}
        </ul>
        {others.length > 0 && (
          <section className="add">
            <h2>Add a card</h2>
            {others.map((c) => (
              <button key={c.id} type="button" onClick={() => add(c.id)}>
                {c.name}
              </button>
            ))}
          </section>
        )}
      </div>
    </main>
  )
}
