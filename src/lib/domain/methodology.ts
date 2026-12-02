// Versioned methodology constants. Any change to weights or thresholds needs
// a new METHODOLOGY_VERSION and a recompute of every hotel's scores.

import type { AgeBand, CategoryKey } from './types'

export const METHODOLOGY_VERSION = '2026.1'

/** Below this coverage a score is not shown ("Málo údajov"). */
export const LOW_DATA_THRESHOLD = 0.5

/**
 * Category weights per age band, in percent (each band sums to 100).
 * Source: Metodika prototype, pending product approval.
 */
export const CATEGORY_WEIGHTS: Record<AgeBand, Record<CategoryKey, number>> = {
  '0-2': { room: 22, food: 12, water: 10, program: 4, safety: 20, surroundings: 8, parents: 10, access: 14 },
  '3-6': { room: 14, food: 14, water: 16, program: 16, safety: 14, surroundings: 10, parents: 8, access: 8 },
  '7-12': { room: 8, food: 10, water: 18, program: 20, safety: 8, surroundings: 22, parents: 8, access: 6 },
  '13+': { room: 12, food: 8, water: 14, program: 18, safety: 4, surroundings: 30, parents: 10, access: 4 },
}

export type Verdict = 'low_data' | 'paradise' | 'very_good' | 'ok' | 'rather_not'

/** ≥85 paradise, 70–84 very good, 50–69 ok, <50 rather not. */
export function verdictFor(score: number | null): Verdict {
  if (score === null) return 'low_data'
  if (score >= 85) return 'paradise'
  if (score >= 70) return 'very_good'
  if (score >= 50) return 'ok'
  return 'rather_not'
}
