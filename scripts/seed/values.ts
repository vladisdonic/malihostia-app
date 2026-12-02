// Resolves a demo hotel's attribute values (template + overrides + unknowns)
// into rows. Shared by the SQL generator and the scoring tests.

import { createHash } from 'node:crypto'
import type { AttributeValue, VerificationStatus } from '../../src/lib/domain/types'
import type { HotelValues } from '../../src/lib/domain/scoring'
import { ATTRIBUTES } from './attributes'
import { TEMPLATE_HOTEL, TEMPLATE_SMALL, type DemoHotel, type ValueSpec, type Values } from './demo'

export interface ResolvedValue {
  key: string
  /** null = explicit unknown row ("Nevieme"). */
  value: AttributeValue | null
  detail: string | null
  status: VerificationStatus
  reports: number
}

const ATTR_BY_KEY = new Map(ATTRIBUTES.map((a) => [a.key, a]))

function hashInt(name: string): number {
  return parseInt(createHash('sha1').update(name).digest('hex').slice(0, 8), 16)
}

function isSpec(v: Values[string]): v is ValueSpec {
  return typeof v === 'object' && v !== null
}

function templateFor(h: DemoHotel): Values {
  if (h.template === 'hotel') return TEMPLATE_HOTEL
  if (h.template === 'small') return TEMPLATE_SMALL
  return {}
}

/** Deterministic verification mix for template values: 55 / 30 / 15 %. */
function defaultStatus(hotelSlug: string, key: string): { status: VerificationStatus; reports: number } {
  const n = hashInt(`${hotelSlug}:${key}`) % 100
  if (n < 55) return { status: 'verified', reports: 0 }
  if (n < 85) return { status: 'hotel_claimed', reports: 0 }
  return { status: 'parents_reported', reports: 3 + (n % 4) }
}

function checkValue(key: string, v: AttributeValue, where: string) {
  const a = ATTR_BY_KEY.get(key)
  if (!a) throw new Error(`Unknown attribute ${key} in ${where}`)
  const ok =
    (a.valueType === 'bool' && typeof v === 'boolean') ||
    (a.valueType === 'number' && typeof v === 'number') ||
    (a.valueType === 'enum' && typeof v === 'string' && !!a.enumOptions?.some((o) => o.value === v)) ||
    (a.valueType === 'text' && typeof v === 'string')
  if (!ok) throw new Error(`Invalid value ${JSON.stringify(v)} for ${a.key} (${a.valueType}) at ${where}`)
}

export function resolveHotelValues(h: DemoHotel): ResolvedValue[] {
  const merged: Values = { ...templateFor(h), ...h.values }
  const unknown = new Set(h.unknown ?? [])
  const out: ResolvedValue[] = []

  for (const [key, raw] of Object.entries(merged)) {
    if (unknown.has(key)) continue
    if (!ATTR_BY_KEY.has(key)) throw new Error(`Unknown attribute ${key} in ${h.slug}`)
    const spec: ValueSpec = isSpec(raw) ? raw : { v: raw }
    // null = not applicable / not collected: no row at all.
    if (spec.v === null) continue
    checkValue(key, spec.v, h.slug)
    const fallback = defaultStatus(h.slug, key)
    const status = spec.status ?? fallback.status
    out.push({
      key,
      value: spec.v,
      detail: spec.detail ?? null,
      status,
      reports: spec.reports ?? (status === 'parents_reported' ? fallback.reports || 3 : 0),
    })
  }

  for (const key of unknown) {
    if (!ATTR_BY_KEY.has(key)) throw new Error(`Unknown attribute ${key} in ${h.slug}`)
    out.push({ key, value: null, detail: null, status: 'unknown', reports: 0 })
  }
  return out
}

/** Values as the scoring engine sees them (unknown rows → null). */
export function scoringValues(h: DemoHotel): HotelValues {
  return Object.fromEntries(resolveHotelValues(h).map((r) => [r.key, r.value]))
}
