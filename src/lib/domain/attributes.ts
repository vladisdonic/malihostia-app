// Attribute definitions: runtime validation (Zod) of rows coming from the
// database, and normalisation of raw values to v ∈ [0, 1].

import * as z from 'zod'
import {
  AGE_BANDS,
  CATEGORY_KEYS,
  type AttributeDefinition,
  type AttributeValue,
  type Normalizer,
} from './types'

const attributeValueSchema = z.union([z.boolean(), z.number(), z.string()])

export const normalizerSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('bool') }),
  z.object({
    type: z.literal('piecewise'),
    points: z
      .array(z.tuple([z.number(), z.number().min(0).max(1)]))
      .min(2)
      .refine((pts) => pts.every((p, i) => i === 0 || p[0] > pts[i - 1][0]), {
        message: 'piecewise points must be sorted by x without duplicates',
      }),
  }),
  z.object({ type: z.literal('map'), map: z.record(z.string(), z.number().min(0).max(1)) }),
  z.object({ type: z.literal('none') }),
])

export const bandWeightsSchema = z.object(
  Object.fromEntries(AGE_BANDS.map((b) => [b, z.number().min(0)])) as Record<
    (typeof AGE_BANDS)[number],
    z.ZodNumber
  >,
)

export const dealbreakerSchema = z.object({
  bands: z.array(z.enum(AGE_BANDS)).min(1),
  when: attributeValueSchema,
  cap: z.number().int().min(0).max(100),
  reason: z.string().min(1),
})

export const appliesWhenSchema = z.union([
  z.object({ attribute: z.string(), equals: attributeValueSchema }).strict(),
  z.object({ attribute: z.string(), notEquals: attributeValueSchema }).strict(),
])

/** Shape of a public.attributes row as returned by Supabase. */
export const attributeRowSchema = z.object({
  key: z.string(),
  category_key: z.enum(CATEGORY_KEYS),
  label: z.string(),
  help_text: z.string().nullable(),
  value_type: z.enum(['bool', 'number', 'enum', 'text']),
  unit: z.string().nullable(),
  enum_options: z.array(z.object({ value: z.string(), label: z.string() })).nullable(),
  normalizer: normalizerSchema,
  weights: bandWeightsSchema,
  dealbreaker: dealbreakerSchema.nullable(),
  applies_when: appliesWhenSchema.nullable(),
  is_premium: z.boolean(),
  is_filterable: z.boolean(),
  is_free_filter: z.boolean(),
  review_question: z.string().nullable().optional(),
})

export type AttributeRow = z.infer<typeof attributeRowSchema>

export function attributeFromRow(input: unknown): AttributeDefinition {
  const row = attributeRowSchema.parse(input)
  if (row.normalizer.type === 'none' && AGE_BANDS.some((b) => row.weights[b] > 0)) {
    throw new Error(`Attribute ${row.key} is informational (normalizer none) but has a weight`)
  }
  return {
    key: row.key,
    categoryKey: row.category_key,
    label: row.label,
    helpText: row.help_text ?? undefined,
    valueType: row.value_type,
    unit: row.unit ?? undefined,
    enumOptions: row.enum_options ?? undefined,
    normalizer: row.normalizer,
    weights: row.weights,
    dealbreaker: row.dealbreaker ?? undefined,
    appliesWhen: row.applies_when ?? undefined,
    isPremium: row.is_premium,
    isFilterable: row.is_filterable,
    isFreeFilter: row.is_free_filter,
    reviewQuestion: row.review_question ?? undefined,
  }
}

export class InvalidAttributeValueError extends Error {
  constructor(normalizer: Normalizer['type'], value: AttributeValue) {
    super(`Value ${JSON.stringify(value)} does not fit a ${normalizer} normalizer`)
    this.name = 'InvalidAttributeValueError'
  }
}

/** Piecewise-linear interpolation through sorted points, clamped at the ends. */
function piecewise(points: [number, number][], x: number): number {
  const first = points[0]
  const last = points[points.length - 1]
  if (x <= first[0]) return first[1]
  if (x >= last[0]) return last[1]
  const i = points.findIndex(([px]) => px >= x)
  const [x0, y0] = points[i - 1]
  const [x1, y1] = points[i]
  return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0)
}

/**
 * Converts a known raw value to v ∈ [0, 1]. Returns null for informational
 * attributes (normalizer "none"), which are never scored.
 */
export function normalizeValue(normalizer: Normalizer, value: AttributeValue): number | null {
  switch (normalizer.type) {
    case 'bool':
      if (typeof value !== 'boolean') throw new InvalidAttributeValueError('bool', value)
      return value ? 1 : 0
    case 'piecewise':
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new InvalidAttributeValueError('piecewise', value)
      }
      return piecewise(normalizer.points, value)
    case 'map': {
      if (typeof value !== 'string' || !(value in normalizer.map)) {
        throw new InvalidAttributeValueError('map', value)
      }
      return normalizer.map[value]
    }
    case 'none':
      return null
  }
}
