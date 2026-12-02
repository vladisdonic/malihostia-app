import * as z from 'zod'
import type { PricingRule } from '@/lib/domain/pricing'

// Database row → domain PricingRule. child_rules is jsonb, so it is validated
// here rather than trusted.

const childRuleSchema = z.object({
  age_from: z.number().int().min(0).max(17),
  age_to: z.number().int().min(0).max(17),
  bed: z.enum(['existing', 'extra', 'cot']),
  type: z.enum(['free', 'percent', 'fixed']),
  value: z.number().min(0),
})

export const PRICING_RULE_SELECT =
  'id, season_from, season_to, room_type, base_price_2_adults_night, board, child_rules, extra_adult_price, local_tax_per_adult_night, local_tax_child_exempt_under, min_nights, source, valid_checked_at, standard_beds, extra_beds_max, cots_max'

export interface PricingRuleRow {
  id: string
  season_from: string
  season_to: string
  room_type: string
  base_price_2_adults_night: number | string
  board: PricingRule['board']
  child_rules: unknown
  extra_adult_price: number | string | null
  local_tax_per_adult_night: number | string
  local_tax_child_exempt_under: number | null
  min_nights: number
  source: PricingRule['source']
  valid_checked_at: string | null
  standard_beds: number
  extra_beds_max: number
  cots_max: number
}

export function pricingRuleFromRow(row: PricingRuleRow): PricingRule {
  const childRules = z.array(childRuleSchema).parse(row.child_rules)
  return {
    id: row.id,
    seasonFrom: row.season_from,
    seasonTo: row.season_to,
    roomType: row.room_type,
    basePrice2AdultsNight: Number(row.base_price_2_adults_night),
    board: row.board,
    childRules: childRules.map((c) => ({ ageFrom: c.age_from, ageTo: c.age_to, bed: c.bed, type: c.type, value: c.value })),
    extraAdultPrice: row.extra_adult_price === null ? null : Number(row.extra_adult_price),
    localTaxPerAdultNight: Number(row.local_tax_per_adult_night),
    localTaxChildExemptUnder: row.local_tax_child_exempt_under,
    minNights: row.min_nights,
    source: row.source,
    validCheckedAt: row.valid_checked_at,
    standardBeds: row.standard_beds,
    extraBedsMax: row.extra_beds_max,
    cotsMax: row.cots_max,
  }
}
