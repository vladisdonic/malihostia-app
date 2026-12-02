import { describe, expect, it } from 'vitest'
import type { HotelSummary } from '@/lib/catalog/queries'
import { activeBands, applySearch, familyScore, matchesCollection, matchesFilter } from './filter'
import { FILTERS, parseSearch, searchToQuery } from './params'

function hotel(p: Partial<HotelSummary> & { slug: string }): HotelSummary {
  const s = (score: number | null) => ({ score, coverage: 1, cappedBy: [] })
  return {
    id: p.slug,
    isDemo: false,
    address: null,
    name: p.slug,
    propertyType: 'hotel',
    stars: 4,
    city: 'X',
    region: { slug: 'liptov', name: 'Liptov' },
    lat: 49,
    lng: 19,
    priceFrom: 100,
    highlights: [],
    warning: null,
    petsAllowed: false,
    vouchers: true,
    scores: { '0-2': s(80), '3-6': s(80), '7-12': s(80), '13+': s(80) },
    rating: null,
    reviewCount: 0,
    freeValues: {},
    lastVerifiedAt: null,
    photos: [],
    ...p,
  }
}

describe('Premium filter values', () => {
  it('uses premiumValues only when attached (members)', () => {
    const free = hotel({ slug: 'a' })
    const member = { ...free, premiumValues: { shallow_area: true } }
    const f = FILTERS.find((x) => x.id === 'plytky')!
    expect(matchesFilter(free, f)).toBe(false)
    expect(matchesFilter(member, f)).toBe(true)
  })
})

describe('parseSearch / searchToQuery', () => {
  it('round-trips the canonical URL from the brief', () => {
    const state = parseSearch({ region: 'liptov', od: '2027-07-12', do: '2027-07-15', deti: '3,7', f: 'bazen,animatori' })
    expect(state).toMatchObject({ region: 'liptov', od: '2027-07-12', do: '2027-07-15', deti: [3, 7], f: ['bazen', 'animatori'] })
    expect(searchToQuery(state)).toBe('?region=liptov&od=2027-07-12&do=2027-07-15&deti=3%2C7&f=animatori%2Cbazen')
  })

  it('drops invalid values instead of failing', () => {
    const state = parseSearch({ region: 'Liptov!', od: 'zajtra', deti: '1,x', f: 'bazen,neexistuje', zoradit: 'zle', pohlad: 'mapa' })
    expect(state).toMatchObject({ region: undefined, od: undefined, deti: [], f: ['bazen'], zoradit: 'index', pohlad: 'mapa' })
  })

  it('drops an inverted date range and takes the first of repeated params', () => {
    expect(parseSearch({ od: '2027-07-15', do: '2027-07-12' })).toMatchObject({ od: undefined, do: undefined })
    expect(parseSearch({ region: ['liptov', 'tatry'] }).region).toBe('liptov')
  })

  it('omits defaults', () => {
    expect(searchToQuery({ zoradit: 'index', pohlad: 'zoznam' })).toBe('')
    expect(searchToQuery({ zoradit: 'cena', pohlad: 'mapa' })).toBe('?zoradit=cena&pohlad=mapa')
  })
})

describe('filters and sorting', () => {
  const f = (id: string) => FILTERS.find((x) => x.id === id)!

  it('evaluates every filter kind', () => {
    const h = hotel({ slug: 'a', petsAllowed: true, priceFrom: 90, freeValues: { pool: true, animators: 'daily', er_distance_min: 18 } })
    expect(matchesFilter(h, f('bazen'))).toBe(true)
    expect(matchesFilter(h, f('animatori'))).toBe(true)
    expect(matchesFilter(h, f('pes'))).toBe(true)
    expect(matchesFilter(h, f('poukaz'))).toBe(true)
    expect(matchesFilter(h, f('cena'))).toBe(true)
    expect(matchesFilter(h, f('pohotovost'))).toBe(true)
    expect(matchesFilter(h, f('menu'))).toBe(false)
    expect(matchesFilter(hotel({ slug: 'b', priceFrom: null }), f('cena'))).toBe(false)
    expect(matchesFilter(hotel({ slug: 'c', freeValues: { animators: 'none' } }), f('animatori'))).toBe(false)
    expect(matchesFilter(hotel({ slug: 'd', freeValues: { er_distance_min: 30 } }), f('pohotovost'))).toBe(false)
  })

  it('uses the family bands, or all four without children', () => {
    expect(activeBands([1, 4])).toEqual(['0-2', '3-6'])
    expect(activeBands([])).toEqual(['0-2', '3-6', '7-12', '13+'])
  })

  it('averages family scores and returns null with too little data', () => {
    const h = hotel({ slug: 'a' })
    h.scores['0-2'].score = 90
    expect(familyScore(h, ['0-2', '3-6'])).toBe(85)
    h.scores['3-6'].score = null
    expect(familyScore(h, ['0-2', '3-6'])).toBeNull()
  })

  it('sorts by index with low-data hotels last, by price and by parents', () => {
    const low = hotel({ slug: 'low', priceFrom: null })
    low.scores['0-2'].score = null
    const top = hotel({ slug: 'top', priceFrom: 150, rating: 4.2, reviewCount: 3 })
    top.scores['0-2'].score = 95
    const mid = hotel({ slug: 'mid', priceFrom: 80, rating: 4.8, reviewCount: 1 })
    const base = { filters: [], ages: [1], allowPremiumFilters: false }
    expect(applySearch([low, mid, top], { ...base, sort: 'index' }).map((h) => h.slug)).toEqual(['top', 'mid', 'low'])
    expect(applySearch([low, mid, top], { ...base, sort: 'cena' }).map((h) => h.slug)).toEqual(['mid', 'top', 'low'])
    expect(applySearch([low, mid, top], { ...base, sort: 'rodicia' }).map((h) => h.slug)).toEqual(['mid', 'top', 'low'])
  })

  it('ignores Premium filters for free users and filters by region', () => {
    const a = hotel({ slug: 'a', freeValues: { kitchenette: false } })
    const b = hotel({ slug: 'b', region: { slug: 'vysoke-tatry', name: 'Vysoké Tatry' } })
    const opts = { filters: ['kuchynka'], sort: 'index' as const, ages: [], region: 'liptov' }
    expect(applySearch([a, b], { ...opts, allowPremiumFilters: false }).map((h) => h.slug)).toEqual(['a'])
    expect(applySearch([a, b], { ...opts, allowPremiumFilters: true })).toEqual([])
  })
})

describe('matchesCollection', () => {
  it('checks free attributes, maxima, pets and vouchers', () => {
    const h = hotel({ slug: 'a', petsAllowed: true, freeValues: { waterslide: true, train_station_min: 5 } })
    expect(matchesCollection(h, { attributes: ['waterslide'] })).toBe(true)
    expect(matchesCollection(h, { attributes: ['kids_pool'] })).toBe(false)
    expect(matchesCollection(h, { max: { train_station_min: 10 } })).toBe(true)
    expect(matchesCollection(h, { max: { train_station_min: 3 } })).toBe(false)
    expect(matchesCollection(h, { max: { er_distance_min: 20 } })).toBe(false)
    expect(matchesCollection(h, { pets: true, vouchers: true })).toBe(true)
    expect(matchesCollection(hotel({ slug: 'b', vouchers: false }), { vouchers: true })).toBe(false)
    expect(matchesCollection(hotel({ slug: 'c' }), { pets: true })).toBe(false)
  })
})
