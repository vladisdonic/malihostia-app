import type { AttributeSource, VerificationStatus } from '@/lib/domain/types'

// Published parent answers → hotel_attributes (brief §12):
// - a parameter changes only with a clear parent consensus (≥ 3 agreeing
//   reviews and at least 2/3 of the answers), then it is "Hlásia rodičia";
// - parents overwrite only unknown values or values that came from parents;
// - values from the editor, the hotel or its website are never overwritten:
//   a disagreeing consensus becomes a data report for the editors.

export const MIN_AGREEING = 3
export const MIN_SHARE = 2 / 3

export interface CurrentValue {
  value: unknown
  source: AttributeSource
  verification: VerificationStatus
  reportsCount: number
}

export type AggregateDecision =
  | { action: 'none' }
  | { action: 'set'; value: boolean; verification: 'parents_reported'; reportsCount: number }
  | { action: 'report'; value: boolean; agreeing: number; total: number }

export function consensus(answers: readonly boolean[]): { value: boolean; agreeing: number } | null {
  const yes = answers.filter(Boolean).length
  const no = answers.length - yes
  const value = yes >= no
  const agreeing = Math.max(yes, no)
  if (agreeing < MIN_AGREEING || agreeing / answers.length < MIN_SHARE || yes === no) return null
  return { value, agreeing }
}

export function decideAttribute(answers: readonly boolean[], current: CurrentValue | null): AggregateDecision {
  const c = consensus(answers)
  if (!c) return { action: 'none' }
  const unknown = !current || current.value === null
  if (unknown || current.source === 'parents') {
    if (current && current.value === c.value && current.verification === 'parents_reported' && current.reportsCount === c.agreeing) return { action: 'none' }
    return { action: 'set', value: c.value, verification: 'parents_reported', reportsCount: c.agreeing }
  }
  if (current.value === c.value) return { action: 'none' }
  return { action: 'report', value: c.value, agreeing: c.agreeing, total: answers.length }
}
