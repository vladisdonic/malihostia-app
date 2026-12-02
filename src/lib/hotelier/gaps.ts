import { applicability, computeHotelScores, potentialGain, type HotelValues } from '@/lib/domain/scoring'
import { AGE_BANDS, type AgeBand, type AttributeDefinition, type CategoryKey } from '@/lib/domain/types'

// "Medzery v údajoch" (brief §13): unknown parameters ranked by how much the
// Detský index could rise if the hotel fills them in and we verify them –
// simulated with the scoring engine, best possible value per parameter.
// The low-data threshold is switched off for the simulation: below 50 %
// coverage the index is hidden ("Málo údajov"), which would make every
// single parameter look like "+100".

const SIMULATION = { lowDataThreshold: 0 }

export interface DataGap {
  key: string
  label: string
  category: CategoryKey
  /** Band with the largest possible gain. */
  band: AgeBand
  gain: number
  gainByBand: Record<AgeBand, number>
  /** Largest band weight: how much the parameter adds to coverage (confidence). */
  weight: number
}

export function dataGaps(attributes: readonly AttributeDefinition[], values: HotelValues): { gaps: DataGap[]; unknown: number; known: number } {
  // Unknown values lower coverage, not the score (methodology): parameters
  // with no score gain still matter because they add coverage.
  const baseline = computeHotelScores(attributes, values, SIMULATION).bands
  const unknownAttrs = attributes.filter(
    (a) =>
      a.normalizer.type !== 'none' &&
      AGE_BANDS.some((b) => a.weights[b] > 0) &&
      (values[a.key] === null || values[a.key] === undefined) &&
      // e.g. pool temperature when the hotel has no pool
      applicability(a, values) === 'applies',
  )
  const gaps = unknownAttrs
    .map((a) => {
      const gainByBand = Object.fromEntries(AGE_BANDS.map((b) => [b, baseline[b].score === null ? 0 : potentialGain(attributes, values, a.key, b, SIMULATION)])) as Record<AgeBand, number>
      const band = AGE_BANDS.reduce((best, b) => (gainByBand[b] > gainByBand[best] ? b : best), AGE_BANDS[0])
      const weight = Math.max(...AGE_BANDS.map((b) => a.weights[b]))
      return { key: a.key, label: a.label, category: a.categoryKey, band, gain: gainByBand[band], gainByBand, weight }
    })
    .sort((x, y) => y.gain - x.gain || y.weight - x.weight || x.label.localeCompare(y.label, 'sk'))
  const known = attributes.filter((a) => values[a.key] !== null && values[a.key] !== undefined).length
  return { gaps, unknown: attributes.length - known, known }
}
