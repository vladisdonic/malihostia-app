import * as z from 'zod'

// An approved price suggestion becomes a pricing_rules row. The model often
// cannot tell the season, so the editor supplies (or confirms) the dates.

export const pricingApprovalSchema = z
  .object({
    seasonFrom: z.iso.date(),
    seasonTo: z.iso.date(),
    roomType: z.string().trim().min(1).max(120),
    basePrice: z.coerce.number().positive().max(10_000),
    board: z.enum(['none', 'breakfast', 'half', 'full', 'all_inclusive']),
    extraAdultPrice: z.coerce.number().min(0).max(10_000).nullable(),
    localTax: z.coerce.number().min(0).max(100),
    minNights: z.coerce.number().int().min(1).max(60),
  })
  .refine((v) => v.seasonTo >= v.seasonFrom, { message: 'season_to before season_from', path: ['seasonTo'] })

export type PricingApproval = z.infer<typeof pricingApprovalSchema>

const childRuleSchema = z.object({
  age_from: z.number().int().min(0).max(17),
  age_to: z.number().int().min(0).max(17),
  bed: z.enum(['existing', 'extra', 'cot']),
  type: z.enum(['free', 'percent', 'fixed']),
  value: z.number().min(0),
})

/** Defaults for the approval form from the suggested rule (dates may be missing). */
export function approvalDefaults(rule: Record<string, unknown>, today: string): PricingApproval {
  const str = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const from = str(rule.season_from) ?? today
  const nextYear = `${Number(from.slice(0, 4)) + 1}${from.slice(4)}`
  const board = z.enum(['none', 'breakfast', 'half', 'full', 'all_inclusive']).safeParse(rule.board)
  return {
    seasonFrom: from,
    seasonTo: str(rule.season_to) ?? nextYear,
    roomType: typeof rule.room_type === 'string' ? rule.room_type.slice(0, 120) : 'Izba',
    basePrice: num(rule.base_price_2_adults_night) ?? 0,
    board: board.success ? board.data : 'none',
    extraAdultPrice: num(rule.extra_adult_price),
    localTax: num(rule.local_tax_per_adult_night) ?? 0,
    minNights: Math.max(1, Math.round(num(rule.min_nights) ?? 1)),
  }
}

/** Child rules from the suggestion, dropping any that do not validate. */
export function suggestedChildRules(rule: Record<string, unknown>): z.infer<typeof childRuleSchema>[] {
  const list = Array.isArray(rule.child_rules) ? rule.child_rules : []
  return list.flatMap((r) => {
    const parsed = childRuleSchema.safeParse(r)
    return parsed.success && parsed.data.age_to >= parsed.data.age_from ? [parsed.data] : []
  })
}
