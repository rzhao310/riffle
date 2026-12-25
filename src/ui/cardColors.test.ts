import { expect, it } from 'vitest'
import { catalogue } from '../catalogue/index.ts'
import { cardColor, hasColor } from './cardColors.ts'

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

it.each(catalogue.cards.map((c) => c.id))('%s has its own readable colour', (id) => {
  expect(hasColor(id)).toBe(true)
  const { fill, ink } = cardColor(id)
  const [hi, lo] = [luminance(fill), luminance(ink)].sort((a, b) => b - a)
  expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(4.5)
})
