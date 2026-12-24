import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { glanceNote, notesFor, rateOf } from '../src/ui/copy.ts'
import './riffle.css'
import { cardOf, catalogue, categories, usePick } from './usePick.ts'

export function Riffle() {
  const pick = usePick()
  const { category, ranked, abroad } = pick
  const sheet = useRef<HTMLDialogElement>(null)
  const index = categories.indexOf(category)
  const [best] = ranked

  return (
    <main className="deck-screen">
      <header>
        <h1>{category.label}</h1>
        <button
          type="button"
          role="switch"
          aria-checked={abroad}
          className="abroad"
          onClick={pick.toggleAbroad}
        >
          Abroad
        </button>
      </header>

      <div className="deck" style={{ '--count': ranked.length } as CSSProperties} aria-hidden="true">
        {catalogue.cards.map((card) => {
          const place = ranked.findIndex((r) => r.cardId === card.id)
          const entry = ranked[place]
          const rate = entry && rateOf(entry.reward)
          return (
            <article
              key={card.id}
              data-card={card.id}
              data-front={place === 0}
              data-out={place < 0}
              style={
                {
                  '--slot': place < 0 ? 0 : ranked.length - 1 - place,
                  zIndex: place < 0 ? 0 : ranked.length - place,
                } as CSSProperties
              }
            >
              <p className="edge">
                <span>{card.shortName}</span>
                <span>{rate?.value}</span>
              </p>
              <div className="face">
                <p className="face-rate">
                  {rate?.value} <span>{rate?.unit}</span>
                </p>
                <p className="face-name">{card.shortName}</p>
                <p className="face-note">{entry && glanceNote(entry, catalogue)}</p>
              </div>
            </article>
          )
        })}
      </div>

      <div className="sr-only">
        <h2>Your cards, best first</h2>
        <ol>
          {ranked.map((r) => (
            <li key={r.cardId}>
              {cardOf(r.cardId).shortName}, {rateOf(r.reward).value} {rateOf(r.reward).unit}
            </li>
          ))}
        </ol>
        {best && notesFor(best, catalogue).map((n) => <p key={n}>{n}</p>)}
      </div>

      <div className="controls">
        <Edge index={index} onMove={pick.preview} onSettle={pick.announce} />
        <button type="button" className="all" onClick={() => sheet.current?.showModal()}>
          All purchase types
        </button>
      </div>

      <dialog
        ref={sheet}
        className="types"
        aria-label="Purchase types"
        onClick={(e) => e.target === sheet.current && sheet.current.close()}
      >
        <div className="types-body">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={c === category}
              onClick={() => {
                sheet.current?.close()
                pick.choose(c.id)
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      </dialog>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {pick.spoken}
      </p>
    </main>
  )
}

interface EdgeProps {
  index: number
  onMove: (id: string) => void
  onSettle: (id: string) => void
}

/** The deck's edge: drag along it to riffle through purchase types. */
function Edge({ index, onMove, onSettle }: EdgeProps) {
  const track = useRef<HTMLDivElement>(null)
  const [used, setUsed] = useState(false)
  const pointer = useRef<number | null>(null)
  const latest = useRef(index)

  const moveTo = (next: number) => {
    const i = Math.max(0, Math.min(categories.length - 1, next))
    if (i !== latest.current) onMove(categories[i].id)
    latest.current = i
  }
  const track1to1 = (e: PointerEvent) => {
    const box = track.current!.getBoundingClientRect()
    moveTo(Math.floor(((e.clientX - box.left) / box.width) * categories.length))
  }
  const down = (e: PointerEvent) => {
    if (pointer.current !== null) return
    pointer.current = e.pointerId
    setUsed(true)
    latest.current = index
    e.currentTarget.setPointerCapture(e.pointerId)
    track1to1(e)
  }
  const end = (e: PointerEvent) => {
    if (e.pointerId !== pointer.current) return
    pointer.current = null
    onSettle(categories[latest.current].id)
  }
  const key = (e: KeyboardEvent) => {
    const next = {
      ArrowLeft: index - 1,
      ArrowDown: index - 1,
      ArrowRight: index + 1,
      ArrowUp: index + 1,
      Home: 0,
      End: categories.length - 1,
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    latest.current = index
    moveTo(next)
  }

  return (
    <div
      ref={track}
      className="edge-track"
      data-tip={used ? undefined : 'Slide along the deck'}
      role="slider"
      tabIndex={0}
      aria-label="Purchase type"
      aria-valuemin={1}
      aria-valuemax={categories.length}
      aria-valuenow={index + 1}
      aria-valuetext={categories[index].label}
      onPointerDown={down}
      onPointerMove={(e) => e.pointerId === pointer.current && track1to1(e)}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={key}
      onKeyUp={(e) => /^(Arrow|Home|End)/.test(e.key) && onSettle(categories[index].id)}
    >
      {categories.map((c, i) => (
        <span key={c.id} data-near={Math.min(3, Math.abs(i - index))} />
      ))}
    </div>
  )
}
