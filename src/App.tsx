import { useEffect, useRef, useState } from 'react'
import { catalogue } from './catalogue/index.ts'
import { CardDetail } from './screens/CardDetail.tsx'
import { Cards } from './screens/Cards.tsx'
import { Credits } from './screens/Credits.tsx'
import { Onboarding } from './screens/Onboarding.tsx'
import { Pick } from './screens/Pick.tsx'
import { Settings } from './screens/Settings.tsx'
import { useStore } from './store/index.ts'
import { useRoute } from './ui/hooks.ts'

const TABS = [
  { id: 'pick', label: 'Pick', icon: <path d="M8 4h8a2 2 0 0 1 2 2v14H6V6a2 2 0 0 1 2-2Z" /> },
  { id: 'credits', label: 'Credits', icon: <path d="M4 12.5 9.5 18 20 6.5" /> },
  {
    id: 'cards',
    label: 'Cards',
    icon: <path d="M3 9h18v11H3zM5 5.5h14M7 2h10" />,
  },
]

export function App() {
  const { cards } = useStore()
  const [route, id] = useRoute()
  const [started, setStarted] = useState(cards.length > 0)
  const view = useRef<HTMLDivElement>(null)
  const place = `${route}/${id ?? ''}`
  const lastPlace = useRef(place)

  // With no cards there's nothing to show, so setup starts again.
  if (started && !cards.length) setStarted(false)

  // Tell screen readers about the new screen by moving focus to its heading.
  useEffect(() => {
    if (lastPlace.current === place) return
    lastPlace.current = place
    const heading = view.current?.querySelector('h1')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus({ preventScroll: true })
  }, [place])

  if (!started) {
    return (
      <div className="app">
        <Onboarding onDone={() => setStarted(true)} />
      </div>
    )
  }

  const userCard = cards.find((c) => c.cardId === id)
  const card = userCard && catalogue.cards.find((c) => c.id === id)
  const tab = route === 'credits' ? 'credits' : route === 'cards' || route === 'settings' ? 'cards' : 'pick'

  return (
    <div className="app">
      <div className="view" ref={view}>
        {route === 'credits' ? (
          <Credits />
        ) : route === 'settings' ? (
          <Settings />
        ) : route === 'cards' ? (
          card ? (
            <CardDetail key={card.id} card={card} userCard={userCard} />
          ) : (
            <Cards />
          )
        ) : (
          <Pick />
        )}
      </div>
      <nav className="tabs" aria-label="Main">
        {TABS.map((t) => (
          <a key={t.id} href={`#/${t.id}`} aria-current={t.id === tab ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {t.icon}
            </svg>
            {t.label}
          </a>
        ))}
      </nav>
    </div>
  )
}
