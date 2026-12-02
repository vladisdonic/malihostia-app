import { describe, expect, it } from 'vitest'
import { analyticsUrl, PRODUCT_EVENTS, stripQuery } from './product-events'

describe('product analytics', () => {
  it('drops query strings and fragments (children ages live in search URLs)', () => {
    expect(stripQuery('https://malihostia.sk/hladat?deti=3,7&region=liptov')).toBe('https://malihostia.sk/hladat')
    expect(stripQuery('https://malihostia.sk/hotel/a#recenzie')).toBe('https://malihostia.sk/hotel/a')
    expect(stripQuery('https://malihostia.sk/')).toBe('https://malihostia.sk/')
  })
  it('tracks exactly the events from the brief and the hotel questionnaire', () => {
    expect([...PRODUCT_EVENTS].sort()).toEqual(
      ['checkout_start', 'filter_apply', 'hotel_view', 'outbound_click', 'paywall_view', 'premium_activated', 'review_submitted', 'search', 'questionnaire_open', 'questionnaire_submit'].sort(),
    )
  })
  it('drops link tokens from private paths', () => {
    expect(analyticsUrl('https://malihostia.sk/dotaznik/abcDEF_-123/odhlasit?x=1')).toBe('https://malihostia.sk/dotaznik/[token]')
    expect(analyticsUrl('https://malihostia.sk/z/tok123')).toBe('https://malihostia.sk/z/[token]')
    expect(analyticsUrl('https://malihostia.sk/hotel/x?deti=3')).toBe('https://malihostia.sk/hotel/x')
    expect(analyticsUrl('https://malihostia.sk/region/a/z/b')).toBe('https://malihostia.sk/region/a/z/b')
    expect(analyticsUrl('/dotaznik/abc')).toBe('/dotaznik/[token]')
  })
})
