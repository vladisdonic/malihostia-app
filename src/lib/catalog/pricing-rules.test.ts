import { describe, expect, it } from 'vitest'
import { pricingRuleFromRow, type PricingRuleRow } from './pricing-rules'

const row: PricingRuleRow = {
  id: 'r1',
  season_from: '2027-06-01',
  season_to: '2027-09-30',
  room_type: 'Rodinná izba',
  base_price_2_adults_night: '129.00',
  board: 'breakfast',
  child_rules: [{ age_from: 0, age_to: 2, bed: 'cot', type: 'free', value: 0 }],
  extra_adult_price: '35.00',
  local_tax_per_adult_night: '1.50',
  local_tax_child_exempt_under: 18,
  min_nights: 1,
  source: 'hotel',
  valid_checked_at: '2026-09-03',
  standard_beds: 2,
  extra_beds_max: 2,
  cots_max: 1,
}

describe('pricingRuleFromRow', () => {
  it('converts numeric strings and child rules', () => {
    const rule = pricingRuleFromRow(row)
    expect(rule.basePrice2AdultsNight).toBe(129)
    expect(rule.extraAdultPrice).toBe(35)
    expect(rule.localTaxPerAdultNight).toBe(1.5)
    expect(rule.childRules).toEqual([{ ageFrom: 0, ageTo: 2, bed: 'cot', type: 'free', value: 0 }])
    expect(pricingRuleFromRow({ ...row, extra_adult_price: null }).extraAdultPrice).toBeNull()
  })

  it('rejects malformed child rules instead of guessing', () => {
    expect(() => pricingRuleFromRow({ ...row, child_rules: [{ age_from: 0, bed: 'sofa' }] })).toThrow()
  })
})
