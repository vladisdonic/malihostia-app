import type { AttributeDefinition, AttributeValue } from '@/lib/domain/types'

// Admin form value → attribute value. "" means unknown (null); anything that
// does not fit the attribute type is rejected instead of guessed.

export type ParsedInput = { ok: true; value: AttributeValue | null } | { ok: false }

export function parseAttributeInput(a: Pick<AttributeDefinition, 'valueType' | 'enumOptions'>, raw: string | null | undefined): ParsedInput {
  const v = (raw ?? '').trim()
  if (v === '') return { ok: true, value: null }
  switch (a.valueType) {
    case 'bool':
      if (v === 'true') return { ok: true, value: true }
      if (v === 'false') return { ok: true, value: false }
      return { ok: false }
    case 'number': {
      const n = Number(v.replace(/\s/g, '').replace(',', '.'))
      return Number.isFinite(n) && n >= 0 ? { ok: true, value: n } : { ok: false }
    }
    case 'enum':
      return (a.enumOptions ?? []).some((o) => o.value === v) ? { ok: true, value: v } : { ok: false }
    case 'text':
      return v.length <= 300 ? { ok: true, value: v } : { ok: false }
  }
}

/** Attribute value → form field string (inverse of parseAttributeInput). */
export function attributeInputValue(value: AttributeValue | null | undefined): string {
  if (value === null || value === undefined) return ''
  return String(value)
}
