import { describe, expect, it } from 'vitest'
import type { AttributeDefinition } from '@/lib/domain/types'
import { ilikePattern } from './ilike'
import { previewImpact } from './impact'
import { approvalDefaults, pricingApprovalSchema, suggestedChildRules } from './pricing-suggestion'
import { slugify } from './slug'

describe('ilikePattern', () => {
  it('matches a substring with LIKE wildcards escaped', () => {
    expect(ilikePattern('Tatry')).toBe('%Tatry%')
    expect(ilikePattern('50%_off\\')).toBe('%50\\%\\_off\\\\%')
  })

  it('drops PostgREST filter syntax so it is safe inside or()', () => {
    expect(ilikePattern('a,city.eq.x)(b"')).toBe('%a city.eq.x  b %')
  })
})

describe('slugify', () => {
  it('matches the hotels.slug format', () => {
    expect(slugify('Hotel Zajačí skok')).toBe('hotel-zajaci-skok')
    expect(slugify('  Penzión „U Tichého ježka“ **** ')).toBe('penzion-u-ticheho-jezka')
    expect(slugify('Ťažká – Ľahká 2')).toBe('tazka-lahka-2')
    expect(slugify('***')).toBe('')
  })
})

describe('pricing suggestions', () => {
  it('fills missing dates and fields for the approval form', () => {
    expect(approvalDefaults({ room_type: 'Suita', base_price_2_adults_night: 110, board: 'breakfast', season_from: null }, '2026-09-28')).toEqual({
      seasonFrom: '2026-09-28',
      seasonTo: '2027-09-28',
      roomType: 'Suita',
      basePrice: 110,
      board: 'breakfast',
      extraAdultPrice: null,
      localTax: 0,
      minNights: 1,
    })
    const d = approvalDefaults({ season_from: '2027-06-01', season_to: '2027-09-30', board: 'weird', min_nights: 2.6, local_tax_per_adult_night: 1.5 }, '2026-09-28')
    expect([d.seasonFrom, d.seasonTo, d.board, d.minNights, d.localTax, d.roomType, d.basePrice]).toEqual(['2027-06-01', '2027-09-30', 'none', 3, 1.5, 'Izba', 0])
  })
  it('validates the approval and child rules', () => {
    expect(pricingApprovalSchema.safeParse({ ...approvalDefaults({ base_price_2_adults_night: 99 }, '2026-09-28'), seasonTo: '2026-01-01' }).success).toBe(false)
    expect(pricingApprovalSchema.safeParse(approvalDefaults({ base_price_2_adults_night: 99 }, '2026-09-28')).success).toBe(true)
    expect(pricingApprovalSchema.safeParse(approvalDefaults({}, '2026-09-28')).success).toBe(false)
    expect(
      suggestedChildRules({
        child_rules: [
          { age_from: 0, age_to: 2, bed: 'cot', type: 'free', value: 0 },
          { age_from: 6, age_to: 3, bed: 'extra', type: 'fixed', value: 20 },
          { age_from: 3, age_to: 11, bed: 'sofa', type: 'fixed', value: 20 },
        ],
      }),
    ).toEqual([{ age_from: 0, age_to: 2, bed: 'cot', type: 'free', value: 0 }])
    expect(suggestedChildRules({})).toEqual([])
  })
})

describe('previewImpact', () => {
  const attr = (w: number): AttributeDefinition =>
    ({ key: 'kids_pool', categoryKey: 'water', label: 'Detský bazén', valueType: 'bool', normalizer: { type: 'bool' }, weights: { '0-2': w, '3-6': w, '7-12': w, '13+': w }, isPremium: false, isFilterable: true, isFreeFilter: true }) as AttributeDefinition
  const other = { key: 'playground', categoryKey: 'program', label: 'Ihrisko', valueType: 'bool', normalizer: { type: 'bool' }, weights: { '0-2': 1, '3-6': 1, '7-12': 1, '13+': 1 }, isPremium: false, isFilterable: false, isFreeFilter: false } as AttributeDefinition
  const hotels = [
    { id: 'a', name: 'A', values: { kids_pool: true, playground: false } },
    { id: 'b', name: 'B', values: { kids_pool: false, playground: true } },
    { id: 'c', name: 'C', values: {} },
  ]
  it('reports rank and score changes and counts affected hotels', () => {
    const r = previewImpact(hotels, [attr(1), other], [attr(0), other])
    expect(r.changedHotels).toBe(2)
    const a = r.rows.find((x) => x.id === 'a')!
    expect(a.before['0-2']).not.toBe(a.after['0-2'])
    expect(a.maxDelta).toBeGreaterThan(0)
    expect(r.rows.find((x) => x.id === 'c')!.maxDelta).toBe(0)
    expect(r.rows.map((x) => x.rankAfter)).toEqual([...r.rows.map((x) => x.rankAfter)].sort((x, y) => x - y))
  })
  it('limits to the top N before or after', () => {
    expect(previewImpact(hotels, [attr(1), other], [attr(1), other], 1).rows).toHaveLength(1)
    expect(previewImpact(hotels, [attr(1), other], [attr(1), other]).changedHotels).toBe(0)
  })
})
