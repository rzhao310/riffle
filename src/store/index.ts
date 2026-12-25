import { useSyncExternalStore } from 'react'
import { emptyState, parseState, type State } from './state.ts'

const KEY = 'riffle'
const listeners = new Set<() => void>()

function read(): State {
  try {
    return parseState(localStorage.getItem(KEY))
  } catch {
    return emptyState
  }
}

let state = read()

/** Applies a change and saves it on this device. */
export function update(change: (state: State) => State) {
  state = change(state)
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Storage is blocked or full. The app still works until it's closed.
  }
  listeners.forEach((l) => l())
}

export function erase() {
  update(() => emptyState)
}

// Keeps two open tabs in step.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return
  state = read()
  listeners.forEach((l) => l())
})

export function useStore(): State {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
}
