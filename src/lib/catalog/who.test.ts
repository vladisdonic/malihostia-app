import { describe, expect, it } from 'vitest'
import { whoFor } from './who'

const s = (score: number | null) => ({ score, coverage: 1, cappedBy: [] })

describe('whoFor', () => {
  it('derives audiences from scores, highlights and the warning', () => {
    const r = whoFor({
      scores: { '0-2': s(91), '3-6': s(75), '7-12': s(60), '13+': s(40) },
      highlights: ['Detský bazén 32 °C'],
      warning: 'Tínedžeri sa môžu nudiť.',
    })
    expect(r.yes).toEqual(['Rodiny s bábätkom', 'Rodiny so škôlkarom', 'Detský bazén 32 °C'])
    expect(r.no).toEqual(['Tínedžeri, skóre je nízke', 'Tínedžeri sa môžu nudiť.'])
  })

  it('says so when nothing speaks against the hotel and ignores low-data bands', () => {
    const r = whoFor({ scores: { '0-2': s(null), '3-6': s(80), '7-12': s(80), '13+': s(70) }, highlights: [], warning: null })
    expect(r.no).toEqual(['Pri žiadnej vekovej skupine nevidíme vážny problém.'])
  })
})
