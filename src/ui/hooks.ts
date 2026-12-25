import { useEffect, useState, useSyncExternalStore } from 'react'
import { todayIn } from '../engine/periods.ts'

const today = () => todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone, new Date())

/** Today's date, refreshed when the app comes back to the front. */
export function useToday(): string {
  const [date, setDate] = useState(today)
  useEffect(() => {
    const refresh = () => setDate(today())
    document.addEventListener('visibilitychange', refresh)
    const timer = setInterval(refresh, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(timer)
    }
  }, [])
  return date
}

/** Goes to a screen, such as "cards/amex-gold". */
export function go(path: string) {
  location.hash = `#/${path}`
}

/** The current screen, from the address after "#/". */
export function useRoute(): string[] {
  const hash = useSyncExternalStore(
    (listener) => {
      window.addEventListener('hashchange', listener)
      return () => window.removeEventListener('hashchange', listener)
    },
    () => location.hash,
  )
  return hash.replace(/^#\/?/, '').split('/')
}

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Matches the browser's own bar to the colour at the top of the screen. */
export function useThemeColor(color: string) {
  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.append(meta)
    }
    const probe = document.createElement('span')
    probe.style.color = color
    document.body.append(probe)
    meta.content = getComputedStyle(probe).color
    probe.remove()
  }, [color])
}
