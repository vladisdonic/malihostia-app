// Shared domain types for the Detský index. Pure data, no I/O.

export const AGE_BANDS = ['0-2', '3-6', '7-12', '13+'] as const
export type AgeBand = (typeof AGE_BANDS)[number]

export const CATEGORY_KEYS = [
  'room',
  'food',
  'water',
  'program',
  'safety',
  'surroundings',
  'parents',
  'access',
] as const
export type CategoryKey = (typeof CATEGORY_KEYS)[number]

export type AttributeValueType = 'bool' | 'number' | 'enum' | 'text'
export type AttributeValue = boolean | number | string

/** `computed` = derived from map data (OSM), e.g. distance to a pharmacy. */
export type VerificationStatus = 'verified' | 'hotel_claimed' | 'parents_reported' | 'computed' | 'unknown'
export type AttributeSource = 'editor' | 'hotel' | 'parents' | 'ai' | 'osm'

/** Converts a raw attribute value to v ∈ [0, 1]. */
export type Normalizer =
  | { type: 'bool' }
  /** Piecewise linear through sorted [x, v] points, clamped at both ends. */
  | { type: 'piecewise'; points: [number, number][] }
  | { type: 'map'; map: Record<string, number> }
  /** Informational only, never scored (weights must be 0). */
  | { type: 'none' }

export type BandWeights = Record<AgeBand, number>

/** Caps the band score when the attribute has the `when` value. */
export interface Dealbreaker {
  bands: AgeBand[]
  when: AttributeValue
  cap: number
  reason: string
}

/**
 * The attribute is scored only when another attribute is known and equals
 * (or does not equal) a value; otherwise it is "not applicable" and affects
 * neither the score nor the coverage.
 */
export type AppliesWhen =
  | { attribute: string; equals: AttributeValue }
  | { attribute: string; notEquals: AttributeValue }

export interface EnumOption {
  value: string
  label: string
}

export interface AttributeDefinition {
  key: string
  categoryKey: CategoryKey
  label: string
  helpText?: string
  valueType: AttributeValueType
  unit?: string
  enumOptions?: EnumOption[]
  normalizer: Normalizer
  weights: BandWeights
  dealbreaker?: Dealbreaker
  appliesWhen?: AppliesWhen
  isPremium: boolean
  isFilterable: boolean
  isFreeFilter: boolean
  /** Yes/no question for parents in the review form (bool attributes only). */
  reviewQuestion?: string
}
