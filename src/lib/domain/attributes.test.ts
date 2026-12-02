import { describe, expect, it } from 'vitest'
import { ATTRIBUTES } from '../../../scripts/seed/attributes'
import { attributeFromRow, InvalidAttributeValueError, normalizeValue, normalizerSchema } from './attributes'

describe('normalizeValue', () => {
  it('maps booleans to 1 and 0', () => {
    expect(normalizeValue({ type: 'bool' }, true)).toBe(1)
    expect(normalizeValue({ type: 'bool' }, false)).toBe(0)
  })

  it('interpolates piecewise points and clamps the ends', () => {
    const pool = { type: 'piecewise' as const, points: [[26, 0], [30, 0.7], [32, 1]] as [number, number][] }
    expect(normalizeValue(pool, 20)).toBe(0)
    expect(normalizeValue(pool, 26)).toBe(0)
    expect(normalizeValue(pool, 28)).toBeCloseTo(0.35)
    expect(normalizeValue(pool, 30)).toBeCloseTo(0.7)
    expect(normalizeValue(pool, 31)).toBeCloseTo(0.85)
    expect(normalizeValue(pool, 40)).toBe(1)
  })

  it('handles decreasing curves (distances)', () => {
    const er = { type: 'piecewise' as const, points: [[10, 1], [20, 0.7], [45, 0]] as [number, number][] }
    expect(normalizeValue(er, 5)).toBe(1)
    expect(normalizeValue(er, 15)).toBeCloseTo(0.85)
    expect(normalizeValue(er, 60)).toBe(0)
  })

  it('maps enum values', () => {
    const animators = { type: 'map' as const, map: { none: 0, seasonal: 0.5, daily: 1 } }
    expect(normalizeValue(animators, 'seasonal')).toBe(0.5)
  })

  it('never scores informational attributes', () => {
    expect(normalizeValue({ type: 'none' }, 'anything')).toBeNull()
  })

  it('rejects values of the wrong type', () => {
    expect(() => normalizeValue({ type: 'bool' }, 'yes')).toThrow(InvalidAttributeValueError)
    expect(() => normalizeValue({ type: 'piecewise', points: [[0, 0], [1, 1]] }, 'x')).toThrow(InvalidAttributeValueError)
    expect(() => normalizeValue({ type: 'piecewise', points: [[0, 0], [1, 1]] }, Number.NaN)).toThrow(
      InvalidAttributeValueError,
    )
    expect(() => normalizeValue({ type: 'map', map: { a: 1 } }, 'b')).toThrow(InvalidAttributeValueError)
    expect(() => normalizeValue({ type: 'map', map: { a: 1 } }, 1)).toThrow(InvalidAttributeValueError)
  })
})

describe('normalizerSchema', () => {
  it('requires sorted piecewise points with values in [0, 1]', () => {
    expect(normalizerSchema.safeParse({ type: 'piecewise', points: [[1, 0], [0, 1]] }).success).toBe(false)
    expect(normalizerSchema.safeParse({ type: 'piecewise', points: [[0, 0], [1, 2]] }).success).toBe(false)
    expect(normalizerSchema.safeParse({ type: 'piecewise', points: [[0, 0]] }).success).toBe(false)
    expect(normalizerSchema.safeParse({ type: 'unknown' }).success).toBe(false)
  })
})

function rowFor(key: string) {
  const a = ATTRIBUTES.find((x) => x.key === key)!
  return {
    key: a.key,
    category_key: a.categoryKey,
    label: a.label,
    help_text: a.helpText ?? null,
    value_type: a.valueType,
    unit: a.unit ?? null,
    enum_options: a.enumOptions ?? null,
    normalizer: a.normalizer,
    weights: a.weights,
    dealbreaker: a.dealbreaker ?? null,
    applies_when: a.appliesWhen ?? null,
    is_premium: a.isPremium,
    is_filterable: a.isFilterable,
    is_free_filter: a.isFreeFilter,
  }
}

describe('attributeFromRow', () => {
  it('round-trips every catalogue attribute from its database shape', () => {
    for (const a of ATTRIBUTES) {
      expect(attributeFromRow(rowFor(a.key))).toEqual(a)
    }
  })

  it('rejects rows with invalid weights or dealbreakers', () => {
    expect(() => attributeFromRow({ ...rowFor('pool'), weights: { '0-2': 1 } })).toThrow()
    expect(() =>
      attributeFromRow({ ...rowFor('pool_fenced'), dealbreaker: { bands: [], when: false, cap: 60, reason: 'x' } }),
    ).toThrow()
  })

  it('rejects informational attributes that carry a weight', () => {
    expect(() => attributeFromRow({ ...rowFor('pool'), normalizer: { type: 'none' } })).toThrow(/informational/)
  })
})
