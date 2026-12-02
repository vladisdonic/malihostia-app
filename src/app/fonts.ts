import { Caveat, Figtree, Fraunces } from 'next/font/google'

// All three families ship full latin-ext coverage (ľ ĺ ť ď ň ô ä ŕ).
export const fraunces = Fraunces({
  subsets: ['latin', 'latin-ext'],
  axes: ['opsz'],
  variable: '--font-fraunces',
  display: 'swap',
})

export const figtree = Figtree({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-figtree',
  display: 'swap',
})

export const caveat = Caveat({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600'],
  variable: '--font-caveat',
  display: 'swap',
  // Decorative hand notes only; not worth competing with the LCP text.
  preload: false,
})

export const fontVariables = [fraunces.variable, figtree.variable, caveat.variable].join(' ')
