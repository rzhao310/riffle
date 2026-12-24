import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/gabarito/wght.css'
import '@fontsource-variable/sofia-sans-extra-condensed/wght.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './base.css'
import { Flood } from './Flood.tsx'
import { FloodIcon, RiffleIcon, ShelfIcon } from './Icons.tsx'
import { Riffle } from './Riffle.tsx'
import { Shelf } from './Shelf.tsx'

const directions = [
  {
    id: 'riffle',
    name: 'Riffle',
    idea: 'A deck of your cards. Drag along the edge and the right one comes to the front.',
    Screen: Riffle,
    Icon: RiffleIcon,
  },
  {
    id: 'flood',
    name: 'Flood',
    idea: 'The best card fills the screen with its colour and name. Tap what you’re buying.',
    Screen: Flood,
    Icon: FloodIcon,
  },
  {
    id: 'shelf',
    name: 'Shelf',
    idea: 'Every purchase already shows its answer, like price labels. Just look.',
    Screen: Shelf,
    Icon: ShelfIcon,
  },
]

const themes = ['Auto', 'Light', 'Dark'] as const

function App() {
  const [id, setId] = useState(() => location.hash.slice(1))
  const [theme, setTheme] = useState(0)
  const current = directions.find((d) => d.id === id)

  const open = (next: string) => {
    history.replaceState(null, '', next ? `#${next}` : location.pathname)
    setId(next)
    scrollTo(0, 0)
  }
  const cycleTheme = () => {
    const next = (theme + 1) % themes.length
    setTheme(next)
    document.documentElement.style.colorScheme = ['light dark', 'light', 'dark'][next]
  }
  const themeButton = (
    <button type="button" onClick={cycleTheme}>
      Theme: {themes[theme]}
    </button>
  )

  if (current) {
    return (
      <div className={`stage ${current.id}`}>
        <nav className="proto-bar" aria-label="Prototype controls">
          {directions.map((d) => (
            <button
              key={d.id}
              type="button"
              aria-current={d === current ? 'page' : undefined}
              onClick={() => open(d.id)}
            >
              {d.name}
            </button>
          ))}
          {themeButton}
          <button type="button" onClick={() => open('')}>
            Icons
          </button>
        </nav>
        <current.Screen />
      </div>
    )
  }

  return (
    <main className="chooser">
      <h1>Three directions for Pick</h1>
      <p>Sample wallet: all five cards, with Prime. Rates come from cards.json.</p>
      <ul>
        {directions.map((d) => (
          <li key={d.id}>
            <button type="button" onClick={() => open(d.id)}>
              <span className="icons">
                <span className="app-icon">
                  <d.Icon />
                </span>
                <span className="app-icon">
                  <d.Icon dark />
                </span>
              </span>
              <strong>{d.name}</strong>
              <span>{d.idea}</span>
            </button>
          </li>
        ))}
      </ul>
      {themeButton}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
