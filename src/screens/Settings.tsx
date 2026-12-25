import { useState } from 'react'
import { catalogue } from '../catalogue/index.ts'
import { sourcedTerms } from '../catalogue/validate.ts'
import { erase } from '../store/index.ts'
import { longDate } from '../ui/copy.ts'
import { useThemeColor } from '../ui/hooks.ts'
import { Sheet } from '../ui/Sheet.tsx'

const oldestCheck = catalogue.cards
  .flatMap(sourcedTerms)
  .map((t) => t.source.checkedOn)
  .sort()[0]

export function Settings() {
  const [erasing, setErasing] = useState(false)
  useThemeColor('light-dark(#ffffff, #0b0c0e)')

  return (
    <main className="screen">
      <div className="plain-top">
        <h1>Settings</h1>
        <a className="outline" href="#/cards">
          Back
        </a>
      </div>
      <div className="scroll list">
        <section>
          <h2>Reminders</h2>
          <p className="fine">Push reminders aren’t ready yet. Check Credits before month end.</p>
        </section>
        <section>
          <h2>Card terms</h2>
          <p className="fine">
            Every term was checked on the issuer’s site on or after {longDate(oldestCheck)}. Open a
            card to see each source.
          </p>
        </section>
        <section>
          <h2>Your data</h2>
          <p className="fine">
            Your cards and ticks are saved only on this device. Riffle never asks for card numbers or
            bank logins.
          </p>
          <button type="button" className="danger" onClick={() => setErasing(true)}>
            Erase everything
          </button>
        </section>
      </div>
      <Sheet open={erasing} onClose={() => setErasing(false)} title="Erase everything?">
        <p className="sheet-text">
          This deletes your cards and every tick from this device. You can’t undo it.
        </p>
        <button type="button" className="danger" onClick={erase}>
          Erase
        </button>
      </Sheet>
    </main>
  )
}
