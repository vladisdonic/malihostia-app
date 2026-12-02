import { describe, expect, it } from 'vitest'
import { CATEGORY_WEIGHTS, verdictFor } from './methodology'
import { AGE_BANDS, CATEGORY_KEYS } from './types'

describe('CATEGORY_WEIGHTS', () => {
  it.each(AGE_BANDS)('band %s covers all categories and sums to 100', (band) => {
    const weights = CATEGORY_WEIGHTS[band]
    expect(Object.keys(weights).sort()).toEqual([...CATEGORY_KEYS].sort())
    expect(Object.values(weights).reduce((a, b) => a + b, 0)).toBe(100)
  })
})

describe('verdictFor', () => {
  it.each([
    [null, 'low_data'],
    [100, 'paradise'],
    [85, 'paradise'],
    [84, 'very_good'],
    [70, 'very_good'],
    [69, 'ok'],
    [50, 'ok'],
    [49, 'rather_not'],
    [0, 'rather_not'],
  ] as const)('%s → %s', (score, verdict) => {
    expect(verdictFor(score)).toBe(verdict)
  })
})
