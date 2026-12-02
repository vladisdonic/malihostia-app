import { describe, expect, it } from 'vitest'
import { BAND_SLUGS, bandFromSlug, median } from './bands'

describe('band slugs', () => {
  it('round-trips every band', () => {
    for (const [band, slug] of Object.entries(BAND_SLUGS)) expect(bandFromSlug(slug)).toBe(band)
    expect(bandFromSlug('s-dedkom')).toBeNull()
  })
})

describe('median', () => {
  it('ignores missing scores', () => {
    expect(median([80, null, 60, 90])).toBe(80)
    expect(median([80, 61])).toBe(71)
    expect(median([null])).toBeNull()
  })
})
