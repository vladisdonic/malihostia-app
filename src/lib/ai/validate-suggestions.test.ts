import { describe, expect, it } from 'vitest'
import type { AttributeDefinition } from '@/lib/domain/types'
import { isPackagePrice, numberInText, quoteOccurs, timeInText, validatePricing, validateSuggestions } from './validate-suggestions'

const w = { '0-2': 1, '3-6': 1, '7-12': 0, '13+': 0 }
const attrs = [
  { key: 'kids_pool', categoryKey: 'water', label: 'Detský bazén', valueType: 'bool', normalizer: { type: 'bool' }, weights: w },
  { key: 'kids_pool_temp', categoryKey: 'water', label: 'Teplota', valueType: 'number', unit: '°C', normalizer: { type: 'none' }, weights: w },
  { key: 'breakfast_from', categoryKey: 'food', label: 'Raňajky od', valueType: 'number', unit: 'h', normalizer: { type: 'none' }, weights: w },
  { key: 'animators', categoryKey: 'program', label: 'Animátori', valueType: 'enum', enumOptions: [{ value: 'none', label: 'Nie' }, { value: 'seasonal', label: 'Sezónne' }], normalizer: { type: 'none' }, weights: w },
  { key: 'attraction', categoryKey: 'surroundings', label: 'Lákadlo', valueType: 'text', normalizer: { type: 'none' }, weights: w },
] as unknown as AttributeDefinition[]

const pages = [
  { url: 'https://h.sk/', text: 'Pre najmenších máme detský bazén s teplotou vody 32 °C.\nRaňajky: formou bufetu v čase od 07.00 – 10.00 hod.' },
  { url: 'https://h.sk/deti', text: 'Animácie prebiehajú počas letnej aj zimnej sezóny.' },
]
const item = (over: Record<string, unknown>) => ({ key: 'kids_pool', value: true, detail: null, evidence_quote: 'detský bazén s teplotou vody', source_url: 'https://h.sk/', confidence: 0.9, ...over }) as never

describe('quote and number checks', () => {
  it('matches quotes regardless of case, spacing and quote style', () => {
    expect(quoteOccurs('„Detský  bazén“', 'máme "detský bazén" pre deti')).toBe(true)
    expect(quoteOccurs('bazén s vírivkou', 'máme detský bazén')).toBe(false)
    expect(quoteOccurs('..', 'anything')).toBe(false)
  })
  it('finds numbers and times in their written forms', () => {
    expect(numberInText(32, 'voda 32 °C')).toBe(true)
    expect(numberInText(1.5, 'poplatok 1,50 €')).toBe(true)
    expect(numberInText(1200.5, 'spolu 1.200,50 €')).toBe(true)
    expect(numberInText(7, 'od 07.00')).toBe(true)
    expect(numberInText(1.5, 'poplatok 1,5 €')).toBe(true)
    expect(numberInText(1200, 'cena 1 200 €')).toBe(true)
    expect(numberInText(3, 'deti do 13 rokov')).toBe(false)
    expect(timeInText(7, 'od 07.00 hod.')).toBe(true)
    expect(timeInText(7.5, 'od 7:30')).toBe(true)
    expect(timeInText(7, 'od 17:00')).toBe(false)
  })
})

describe('validateSuggestions', () => {
  it('keeps well-evidenced suggestions and fixes the source page', () => {
    const r = validateSuggestions(
      [item({}), item({ key: 'animators', value: 'seasonal', evidence_quote: 'počas letnej aj zimnej sezóny', source_url: 'https://h.sk/' }), item({ key: 'breakfast_from', value: 7, evidence_quote: 'v čase od 07.00 – 10.00 hod.' })],
      attrs,
      pages,
    )
    expect(r.dropped).toEqual([])
    expect(r.kept.map((k) => [k.key, k.sourceUrl])).toEqual([
      ['kids_pool', 'https://h.sk/'],
      ['animators', 'https://h.sk/deti'],
      ['breakfast_from', 'https://h.sk/'],
    ])
  })

  it('drops invented quotes, wrong types, unknown keys and numbers not in the quote', () => {
    const r = validateSuggestions(
      [
        item({ evidence_quote: 'bazén je vyhrievaný na 30 °C' }),
        item({ evidence_quote: 'nie je na stránke', source_url: 'https://other.sk/' }),
        item({ key: 'kids_pool', value: 'áno' }),
        item({ key: 'nope' }),
        item({ key: 'animators', value: 'daily', evidence_quote: 'počas letnej aj zimnej sezóny' }),
        item({ key: 'kids_pool_temp', value: 30, evidence_quote: 'detský bazén s teplotou vody 32 °C' }),
        item({ key: 'attraction', value: '  ' }),
      ],
      attrs,
      pages,
    )
    expect(r.kept).toEqual([])
    expect(r.dropped.map((d) => d.reason)).toEqual(['quote_not_found', 'unknown_source', 'invalid_value', 'unknown_attribute', 'invalid_value', 'number_not_in_quote', 'invalid_value'])
  })

  it('keeps the most confident of duplicate keys and clamps confidence', () => {
    const r = validateSuggestions([item({ confidence: 0.4 }), item({ confidence: 3, detail: '  ' }), item({ confidence: 0.1 })], attrs, pages)
    expect(r.kept).toHaveLength(1)
    expect(r.kept[0].confidence).toBe(1)
    expect(r.kept[0].detail).toBeNull()
    expect(r.dropped.map((d) => d.reason)).toEqual(['duplicate', 'duplicate'])
  })
})

describe('validatePricing', () => {
  const pricePages = [{ url: 'https://h.sk/', text: '59 € izba/noc*\nIzba Štandard' }]
  const price = (over: Record<string, unknown>) =>
    ({ season_from: null, season_to: null, room_type: 'Štandard', base_price_2_adults_night: 59, board: 'breakfast', extra_adult_price: null, child_rules: [], local_tax_per_adult_night: null, min_nights: null, evidence_quote: '59 € izba/noc', source_url: 'https://h.sk/x', ...over }) as never
  it('requires the quote on a page and the price in the quote', () => {
    const r = validatePricing([price({}), price({ evidence_quote: '69 € izba' }), price({ base_price_2_adults_night: 0 }), price({ base_price_2_adults_night: 65 })], pricePages)
    expect(r.kept).toHaveLength(1)
    expect(r.kept[0].source_url).toBe('https://h.sk/')
    expect(r.dropped.map((d) => d.reason)).toEqual(['quote_not_found', 'invalid', 'number_not_in_quote'])
  })
})

describe('isPackagePrice', () => {
  it('recognises per-person and multi-night package prices', () => {
    expect(isPackagePrice('od 264 € / osoba / 2 noci (s vernostným profilom od 225 €)')).toBe(true)
    expect(isPackagePrice('Wellness & Spa pobyt Silvester od 849 € / osoba / 3 noci')).toBe(true)
    expect(isPackagePrice('cena 45 € na osobu a noc')).toBe(true)
    expect(isPackagePrice('7 nocí za 690 €')).toBe(true)
    expect(isPackagePrice('59 € izba/noc*')).toBe(false)
    expect(isPackagePrice('Izba Superior 86 € za noc')).toBe(false)
  })
})
