import { CATEGORY_KEYS, type AttributeDefinition, type CategoryKey } from '@/lib/domain/types'

// Review form steps (brief §12): per category the yes/no questions derived
// from attributes (attributes.review_question) plus a 1–5 star rating.

export interface ReviewStep {
  category: CategoryKey
  questions: { key: string; text: string }[]
}

export function reviewSteps(attributes: readonly AttributeDefinition[]): ReviewStep[] {
  return CATEGORY_KEYS.map((category) => ({
    category,
    questions: attributes
      .filter((a) => a.categoryKey === category && a.valueType === 'bool' && a.reviewQuestion)
      .map((a) => ({ key: a.key, text: a.reviewQuestion! })),
  }))
}
