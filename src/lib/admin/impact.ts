import { computeHotelScores, type HotelValues } from '@/lib/domain/scoring'
import { AGE_BANDS, type AgeBand, type AttributeDefinition } from '@/lib/domain/types'

// Preview of a weight / normalizer change before saving it (brief §14:
// "náhľad dopadu na skóre, diff top 20 hotelov"). Pure: all hotels' values
// are passed in, both methodologies are computed in memory.

export interface ImpactHotel {
  id: string
  name: string
  values: HotelValues
}

export interface ImpactRow {
  id: string
  name: string
  before: Record<AgeBand, number | null>
  after: Record<AgeBand, number | null>
  rankBefore: number
  rankAfter: number
  /** Largest absolute score change across bands (null ↔ number counts as 100). */
  maxDelta: number
}

function mean(scores: Record<AgeBand, number | null>): number {
  const v = AGE_BANDS.map((b) => scores[b])
  return v.some((x) => x === null) ? -1 : (v as number[]).reduce((a, b) => a + b, 0) / v.length
}

export function previewImpact(
  hotels: readonly ImpactHotel[],
  before: readonly AttributeDefinition[],
  after: readonly AttributeDefinition[],
  limit = 20,
): { rows: ImpactRow[]; changedHotels: number } {
  const compute = (attrs: readonly AttributeDefinition[], values: HotelValues) => {
    const s = computeHotelScores(attrs, values)
    return Object.fromEntries(AGE_BANDS.map((b) => [b, s.bands[b].score])) as Record<AgeBand, number | null>
  }
  const scored = hotels.map((h) => ({ id: h.id, name: h.name, before: compute(before, h.values), after: compute(after, h.values) }))
  const rank = (key: 'before' | 'after') => {
    const order = [...scored].sort((a, b) => mean(b[key]) - mean(a[key]) || a.name.localeCompare(b.name, 'sk'))
    return new Map(order.map((h, i) => [h.id, i + 1]))
  }
  const rb = rank('before')
  const ra = rank('after')
  const rows = scored.map((h) => {
    const maxDelta = Math.max(
      ...AGE_BANDS.map((b) => {
        const x = h.before[b]
        const y = h.after[b]
        if (x === null && y === null) return 0
        if (x === null || y === null) return 100
        return Math.abs(y - x)
      }),
    )
    return { ...h, rankBefore: rb.get(h.id)!, rankAfter: ra.get(h.id)!, maxDelta }
  })
  return {
    rows: rows.filter((r) => r.rankBefore <= limit || r.rankAfter <= limit).sort((a, b) => a.rankAfter - b.rankAfter).slice(0, limit),
    changedHotels: rows.filter((r) => r.maxDelta > 0).length,
  }
}
