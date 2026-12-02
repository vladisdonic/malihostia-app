// Detský index (brief §6). Pure: no I/O, deterministic, order-independent.
//
// Per age band b and category c (only attributes with w(a, b) > 0 that apply):
//   S(c, b)        = 100 · Σ w·v / Σ w            over known attributes
//   coverage(c, b) = Σ w known / Σ w relevant
//   S(c, b) is null ("Málo údajov") when coverage < LOW_DATA_THRESHOLD.
//
// Overall for band b: each category contributes with weight W(c, b) scaled by
// its coverage, i.e. a weighted mean of all known attribute values where an
// attribute weighs W(c, b) · w(a, b) / Σ w relevant(c, b). With full data this
// equals the plain W-weighted mean of category scores; with partial data a
// thinly covered category counts proportionally less instead of flipping in
// and out at the threshold. This keeps the index monotone: adding a positive
// value never lowers it.
//   coverage(b) = Σ W · coverage(c, b) / Σ W        over relevant categories
//   overall is null when coverage(b) < LOW_DATA_THRESHOLD.
//
// Dealbreakers cap the overall band score and are reported in `cappedBy`.

import { normalizeValue } from './attributes'
import { CATEGORY_WEIGHTS, LOW_DATA_THRESHOLD, METHODOLOGY_VERSION } from './methodology'
import {
  AGE_BANDS,
  CATEGORY_KEYS,
  type AgeBand,
  type AttributeDefinition,
  type AttributeValue,
  type CategoryKey,
} from './types'

/** Known values by attribute key; missing or null means unknown. */
export type HotelValues = Readonly<Record<string, AttributeValue | null | undefined>>

export interface ScoreCell {
  /** 0–100, null when coverage is below the threshold (or nothing is relevant). */
  score: number | null
  /** 0–1, share of relevant weight with a known value. */
  coverage: number
}

export interface BandScore extends ScoreCell {
  /** Dealbreaker reasons that apply to this band. */
  cappedBy: string[]
  categories: Record<CategoryKey, ScoreCell>
}

export interface HotelScores {
  methodologyVersion: string
  bands: Record<AgeBand, BandScore>
}

export interface ScoringOptions {
  methodologyVersion?: string
  categoryWeights?: Record<AgeBand, Record<CategoryKey, number>>
  lowDataThreshold?: number
}

type Applicability = 'applies' | 'not_applicable'

export function applicability(a: AttributeDefinition, values: HotelValues): Applicability {
  const rule = a.appliesWhen
  if (!rule) return 'applies'
  const parent = values[rule.attribute]
  // Unknown parent: we cannot rule the attribute out, so it stays relevant
  // (and counts against coverage if its own value is unknown too).
  if (parent === null || parent === undefined) return 'applies'
  const matches = 'equals' in rule ? parent === rule.equals : parent !== rule.notEquals
  return matches ? 'applies' : 'not_applicable'
}

function round(score: number): number {
  return Math.round(score)
}

export function computeHotelScores(
  attributes: readonly AttributeDefinition[],
  values: HotelValues,
  options: ScoringOptions = {},
): HotelScores {
  const methodologyVersion = options.methodologyVersion ?? METHODOLOGY_VERSION
  const categoryWeights = options.categoryWeights ?? CATEGORY_WEIGHTS
  const threshold = options.lowDataThreshold ?? LOW_DATA_THRESHOLD

  const known = new Set(attributes.map((a) => a.key))
  for (const key of Object.keys(values)) {
    if (!known.has(key)) throw new Error(`Value for unknown attribute "${key}"`)
  }

  // Normalise once; order of `attributes` does not matter from here on.
  const normalized = new Map<string, number | null>()
  for (const a of attributes) {
    const raw = values[a.key]
    normalized.set(a.key, raw === null || raw === undefined ? null : normalizeValue(a.normalizer, raw))
  }

  const bands = {} as Record<AgeBand, BandScore>

  for (const band of AGE_BANDS) {
    const sums = Object.fromEntries(
      CATEGORY_KEYS.map((c) => [c, { weighted: 0, knownWeight: 0, totalWeight: 0 }]),
    ) as Record<CategoryKey, { weighted: number; knownWeight: number; totalWeight: number }>
    const cappedBy = new Set<string>()
    let cap = 100

    for (const a of attributes) {
      const w = a.weights[band]
      if (applicability(a, values) === 'not_applicable') continue

      const raw = values[a.key]
      if (a.dealbreaker && a.dealbreaker.bands.includes(band) && raw !== null && raw !== undefined) {
        if (raw === a.dealbreaker.when) {
          cappedBy.add(a.dealbreaker.reason)
          cap = Math.min(cap, a.dealbreaker.cap)
        }
      }

      if (w <= 0 || a.normalizer.type === 'none') continue
      const s = sums[a.categoryKey]
      s.totalWeight += w
      const v = normalized.get(a.key)
      if (v !== null && v !== undefined) {
        s.weighted += w * v
        s.knownWeight += w
      }
    }

    const categories = {} as Record<CategoryKey, ScoreCell>
    let overallNumerator = 0
    let overallDenominator = 0
    let coverageNumerator = 0
    let coverageDenominator = 0

    for (const c of CATEGORY_KEYS) {
      const { weighted, knownWeight, totalWeight } = sums[c]
      if (totalWeight === 0) {
        categories[c] = { score: null, coverage: 0 }
        continue
      }
      const coverage = knownWeight / totalWeight
      const mean = knownWeight > 0 ? weighted / knownWeight : 0
      categories[c] = {
        score: coverage >= threshold && knownWeight > 0 ? round(100 * mean) : null,
        coverage,
      }

      const W = categoryWeights[band][c]
      coverageNumerator += W * coverage
      coverageDenominator += W
      // Σ_a (W·w/T)·v and Σ_a (W·w/T) over known attributes of the category.
      overallNumerator += (W * weighted) / totalWeight
      overallDenominator += (W * knownWeight) / totalWeight
    }

    const coverage = coverageDenominator > 0 ? coverageNumerator / coverageDenominator : 0
    let score: number | null = null
    if (coverage >= threshold && overallDenominator > 0) {
      score = Math.min(round((100 * overallNumerator) / overallDenominator), cap)
    }

    bands[band] = { score, coverage, cappedBy: [...cappedBy].sort(), categories }
  }

  return { methodologyVersion, bands }
}

/** Rows for public.hotel_scores (category_key null = overall). */
export interface HotelScoreRow {
  hotel_id: string
  age_band: AgeBand
  category_key: CategoryKey | null
  score: number | null
  coverage: number
  capped_by: string[]
  methodology_version: string
}

export function toScoreRows(hotelId: string, scores: HotelScores): HotelScoreRow[] {
  const coverage = (c: number) => Math.round(c * 1000) / 1000
  return AGE_BANDS.flatMap((band) => {
    const b = scores.bands[band]
    return [
      {
        hotel_id: hotelId,
        age_band: band,
        category_key: null,
        score: b.score,
        coverage: coverage(b.coverage),
        capped_by: b.cappedBy,
        methodology_version: scores.methodologyVersion,
      },
      ...CATEGORY_KEYS.map((c) => ({
        hotel_id: hotelId,
        age_band: band,
        category_key: c,
        score: b.categories[c].score,
        coverage: coverage(b.categories[c].coverage),
        capped_by: [],
        methodology_version: scores.methodologyVersion,
      })),
    ]
  })
}

/**
 * Upper bound of the overall band score if the given unknown attribute became
 * the best possible value. Used by the hotelier "Medzery v údajoch" view.
 */
export function potentialGain(
  attributes: readonly AttributeDefinition[],
  values: HotelValues,
  attributeKey: string,
  band: AgeBand,
  options: ScoringOptions = {},
): number {
  const a = attributes.find((x) => x.key === attributeKey)
  if (!a) throw new Error(`Unknown attribute "${attributeKey}"`)
  const current = values[attributeKey]
  if (current !== null && current !== undefined) return 0
  const best = bestValue(a)
  if (best === null) return 0
  const before = computeHotelScores(attributes, values, options).bands[band].score ?? 0
  const after = computeHotelScores(attributes, { ...values, [attributeKey]: best }, options).bands[band].score ?? 0
  return Math.max(0, after - before)
}

/** The raw value with the highest normalised score, or null if not scored. */
export function bestValue(a: AttributeDefinition): AttributeValue | null {
  const n = a.normalizer
  switch (n.type) {
    case 'bool':
      return true
    case 'piecewise':
      return n.points.reduce((best, p) => (p[1] > best[1] ? p : best))[0]
    case 'map':
      return Object.entries(n.map).reduce((best, e) => (e[1] > best[1] ? e : best))[0]
    case 'none':
      return null
  }
}
