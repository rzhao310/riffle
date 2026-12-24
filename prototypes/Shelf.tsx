import { notesFor, rateOf } from '../src/ui/copy.ts'
import './shelf.css'
import { answerFor, cardOf, catalogue, categories, usePick } from './usePick.ts'

export function Shelf() {
  const pick = usePick()
  const { abroad } = pick

  return (
    <main className="shelf-screen">
      <header>
        <h1>What are you buying?</h1>
        <button type="button" role="switch" aria-checked={abroad} onClick={pick.toggleAbroad}>
          Abroad
        </button>
      </header>

      <ul>
        {categories.map((category) => {
          const [best, ...rest] = answerFor(category.id, abroad)
          const card = cardOf(best.cardId)
          const rate = rateOf(best.reward)
          const open = category.id === pick.category.id
          return (
            <li key={category.id} data-open={open}>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={open ? 'shelf-details' : undefined}
                onClick={() => pick.choose(category.id)}
              >
                <span className="buying">{category.label}</span>
                <span className="use" data-card={card.id}>
                  {card.shortName}
                </span>
                <span className="price">
                  {rate.value}
                  <small>{rate.unit}</small>
                </span>
              </button>
              {open && (
                <div id="shelf-details" className="details">
                  {notesFor(best, catalogue).map((note) => (
                    <p key={note}>{note}</p>
                  ))}
                  <ol aria-label="Backups">
                    {rest.slice(0, 2).map((r) => (
                      <li key={r.cardId}>
                        {cardOf(r.cardId).shortName} <b>{rateOf(r.reward).value}</b>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {pick.spoken}
      </p>
    </main>
  )
}
