// Hotel questionnaire (import phase 2, §C): which parameters to ask a hotel
// about, in which order, and how to read its answers. Pure functions.

import { CATEGORY_WEIGHTS } from './methodology'
import { applicability, type HotelValues } from './scoring'
import { AGE_BANDS, CATEGORY_KEYS, type AttributeDefinition, type AttributeValue, type CategoryKey } from './types'

/** Above this an answer is a typo, whatever the unit. */
export const MAX_NUMBER_ANSWER = 100_000
export const MAX_DETAIL = 300
const ASKABLE_TYPES = new Set(['bool', 'number', 'enum'])

const scored = (a: AttributeDefinition) => a.normalizer.type !== 'none' && AGE_BANDS.some((b) => a.weights[b] > 0)

/**
 * Coverage one answer adds, averaged over the age bands: the attribute's
 * share of its category's weight times the category's share of the index.
 * `relevant` includes `a`.
 */
function coverageGain(a: AttributeDefinition, relevant: readonly AttributeDefinition[]): number {
  let sum = 0
  for (const band of AGE_BANDS) {
    if (a.weights[band] <= 0) continue
    const categoryTotal = (c: CategoryKey) => relevant.reduce((acc, r) => acc + (r.categoryKey === c ? r.weights[band] : 0), 0)
    const indexTotal = CATEGORY_KEYS.filter((c) => categoryTotal(c) > 0).reduce((acc, c) => acc + CATEGORY_WEIGHTS[band][c], 0)
    sum += (a.weights[band] / categoryTotal(a.categoryKey)) * (CATEGORY_WEIGHTS[band][a.categoryKey] / indexTotal)
  }
  return sum / AGE_BANDS.length
}

/**
 * Parameters worth asking: scored, applicable, with no value yet and no
 * suggestion waiting for an editor, most coverage first.
 */
export function questionnaireAttributes(
  attributes: readonly AttributeDefinition[],
  values: HotelValues,
  pendingKeys: ReadonlySet<string>,
): AttributeDefinition[] {
  const relevant = attributes.filter((a) => scored(a) && applicability(a, values) === 'applies')
  const gain = new Map(relevant.map((a) => [a.key, coverageGain(a, relevant)]))
  return relevant
    .filter((a) => ASKABLE_TYPES.has(a.valueType) && (values[a.key] === null || values[a.key] === undefined) && !pendingKeys.has(a.key))
    .sort((x, y) => gain.get(y.key)! - gain.get(x.key)! || x.key.localeCompare(y.key))
}

export type QuestionnaireAnswer = { key: string; value: AttributeValue; detail: string | null }

/** Form field names of one question. */
export const answerField = (key: string) => `v_${key}`
export const detailField = (key: string) => `d_${key}`

function parseValue(a: AttributeDefinition, raw: string): AttributeValue | null | 'invalid' {
  if (raw === '') return null
  switch (a.valueType) {
    case 'bool':
      return raw === 'true' ? true : raw === 'false' ? false : 'invalid'
    case 'number': {
      const n = Number(raw.replace(',', '.'))
      return Number.isFinite(n) && n >= 0 && n <= MAX_NUMBER_ANSWER ? n : 'invalid'
    }
    case 'enum':
      return a.enumOptions?.some((o) => o.value === raw) ? raw : 'invalid'
    default:
      return 'invalid'
  }
}

/**
 * Reads the answers to `attributes` from form fields. An empty answer is
 * "Neviem" and is skipped; a note without an answer is dropped.
 */
export function parseQuestionnaireAnswers(
  attributes: readonly AttributeDefinition[],
  form: Readonly<Record<string, string | undefined>>,
): { answers: QuestionnaireAnswer[]; invalid: string[] } {
  const answers: QuestionnaireAnswer[] = []
  const invalid: string[] = []
  for (const a of attributes) {
    const value = parseValue(a, (form[answerField(a.key)] ?? '').trim())
    const detail = (form[detailField(a.key)] ?? '').trim()
    if (value === 'invalid' || detail.length > MAX_DETAIL) invalid.push(a.key)
    else if (value !== null) answers.push({ key: a.key, value, detail: detail || null })
  }
  return { answers, invalid }
}
