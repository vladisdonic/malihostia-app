import type { AgeBand } from '@/lib/domain/types'

// Region × age landing slugs (brief §15): /region/liptov/s-babatkom …
export const BAND_SLUGS: Record<AgeBand, string> = {
  '0-2': 's-babatkom',
  '3-6': 's-predskolakmi',
  '7-12': 'so-skolakmi',
  '13+': 's-tinedzermi',
}

export function bandFromSlug(slug: string): AgeBand | null {
  const hit = (Object.entries(BAND_SLUGS) as [AgeBand, string][]).find(([, s]) => s === slug)
  return hit ? hit[0] : null
}

/** Median of the non-null values, rounded; null when there are none. */
export function median(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x !== null).sort((a, b) => a - b)
  if (!v.length) return null
  const mid = Math.floor(v.length / 2)
  return Math.round(v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2)
}
