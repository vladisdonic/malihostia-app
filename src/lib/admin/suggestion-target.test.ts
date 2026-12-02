import { describe, expect, it } from 'vitest'
import { suggestionTarget } from './suggestion-target'

describe('suggestionTarget', () => {
  it('labels each origin', () => {
    expect(suggestionTarget('ai', true)).toEqual({ source: 'ai', verification: 'hotel_claimed' })
    expect(suggestionTarget('osm', 800)).toEqual({ source: 'osm', verification: 'computed' })
    expect(suggestionTarget('questionnaire', false)).toEqual({ source: 'hotel', verification: 'hotel_claimed' })
  })

  it('stores an unknown value as unknown', () => {
    expect(suggestionTarget('osm', null)).toEqual({ source: 'osm', verification: 'unknown' })
  })
})
