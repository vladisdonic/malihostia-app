import type { AttributeSource, VerificationStatus } from '@/lib/domain/types'

export type SuggestionOrigin = 'ai' | 'osm' | 'questionnaire'

/** How an approved suggestion is stored and labelled publicly. */
export function suggestionTarget(origin: SuggestionOrigin, value: unknown): { source: AttributeSource; verification: VerificationStatus } {
  const source: AttributeSource = origin === 'questionnaire' ? 'hotel' : origin
  if (value === null) return { source, verification: 'unknown' }
  return { source, verification: origin === 'osm' ? 'computed' : 'hotel_claimed' }
}
