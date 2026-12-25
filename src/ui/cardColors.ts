/** Colours that identify a card. They're ours, not the issuers'. */
const COLORS: Record<string, { fill: string; ink: string }> = {
  'amex-gold': { fill: '#f5b921', ink: '#211800' },
  'chase-sapphire-preferred': { fill: '#2450d6', ink: '#ffffff' },
  'chase-freedom-unlimited': { fill: '#0a7069', ink: '#ffffff' },
  'discover-it-cash-back': { fill: '#ee6c30', ink: '#220d00' },
  'prime-visa': { fill: '#8c2c6e', ink: '#ffffff' },
}
const FALLBACK = { fill: '#3a3d45', ink: '#ffffff' }

export const hasColor = (cardId: string) => cardId in COLORS
export const cardColor = (cardId: string) => COLORS[cardId] ?? FALLBACK

/** Sets the colours for an element and everything inside it. */
export function cardStyle(cardId: string): React.CSSProperties {
  const { fill, ink } = cardColor(cardId)
  return { '--card': fill, '--on-card': ink } as React.CSSProperties
}
