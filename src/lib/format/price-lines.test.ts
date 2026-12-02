import { describe, expect, it } from 'vitest'
import { assumptionText, priceLineAmount, priceLineLabel } from './price-lines'

const plain = (s: string) => s.replaceAll(' ', ' ')

describe('price lines', () => {
  it('labels every line kind like the prototype', () => {
    expect(plain(priceLineLabel({ kind: 'room', roomType: 'Rodinná izba', nights: 3, unitPrice: 129, amount: 387 }))).toBe('Rodinná izba, 3 noci × 129 €')
    expect(plain(priceLineLabel({ kind: 'child', childIndex: 0, age: 1, bed: 'cot', pricedAsAdult: false, nights: 3, unitPrice: 0, amount: 0 }))).toBe('Dieťa 1 r., postieľka')
    expect(plain(priceLineLabel({ kind: 'child', childIndex: 1, age: 4, bed: 'extra', pricedAsAdult: false, nights: 3, unitPrice: 25, amount: 75 }))).toBe('Dieťa 4 r., prístelka 3 × 25 €')
    expect(plain(priceLineLabel({ kind: 'child', childIndex: 1, age: 15, bed: 'existing', pricedAsAdult: true, nights: 2, unitPrice: 35, amount: 70 }))).toBe('Dieťa 15 r., lôžko (ako dospelý) 2 × 35 €')
    expect(plain(priceLineLabel({ kind: 'extra_adult', bed: 'extra', nights: 3, unitPrice: 35, amount: 105 }))).toBe('Ďalší dospelý, prístelka 3 × 35 €')
    expect(plain(priceLineLabel({ kind: 'tax', persons: 2, nights: 3, unitPrice: 1.5, amount: 9 }))).toBe('Daň z ubytovania 2 × 3 × 1,50 €')
  })

  it('shows zero as "zdarma"', () => {
    expect(priceLineAmount({ kind: 'tax', persons: 2, nights: 3, unitPrice: 0, amount: 0 })).toBe('zdarma')
    expect(plain(priceLineAmount({ kind: 'tax', persons: 2, nights: 3, unitPrice: 1.5, amount: 9 }))).toBe('9 €')
  })

  it('explains assumptions and hides the generic one', () => {
    expect(assumptionText({ code: 'estimate' })).toBeNull()
    expect(assumptionText({ code: 'age_on_arrival' })).toContain('k dňu príchodu')
    expect(plain(assumptionText({ code: 'nights_outside_seasons', nights: ['2026-09-28', '2026-09-29'] })!)).toContain('2 noci')
    expect(assumptionText({ code: 'child_priced_as_adult', childIndex: 0, age: 15 })).toContain('15 r.')
    expect(plain(assumptionText({ code: 'stale_price', checkedAt: '2026-01-03' })!)).toContain('3. 1. 2026')
    expect(assumptionText({ code: 'stale_price', checkedAt: null })).toContain('Nevieme')
    expect(assumptionText({ code: 'unverified_source', source: 'parents' })).toContain('rodičia')
    expect(assumptionText({ code: 'unverified_source', source: 'ai' })).toContain('automaticky')
  })
})
