import type { AttributeDefinition, AttributeValue } from '@/lib/domain/types'
import type { ExtractedAttribute, ExtractedPricing } from './extraction-schema'

// Mechanical checks on model output before an editor ever sees it:
// the value fits the parameter, the page URL is one we fetched, and the
// evidence quote really occurs on that page (numbers: in the quote too).
// This turns "the model invented something" into "the suggestion is dropped".

export type DropReason = 'unknown_attribute' | 'invalid_value' | 'unknown_source' | 'quote_not_found' | 'number_not_in_quote' | 'duplicate'

export interface ValidSuggestion {
  key: string
  value: AttributeValue
  detail: string | null
  evidenceQuote: string
  sourceUrl: string
  confidence: number
}

export interface ValidationResult {
  kept: ValidSuggestion[]
  dropped: { key: string; reason: DropReason; value: unknown; quote: string }[]
}

/** Case-, whitespace- and quote-style-insensitive form used for matching. */
export function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/[   ]/g, ' ')
    .replace(/[„“”"«»]/g, '"')
    .replace(/[‚‘’']/g, "'")
    .replace(/[–—−]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}

export function quoteOccurs(quote: string, pageText: string): boolean {
  const q = normalizeForMatch(quote).replace(/^["'\s.]+|["'\s.]+$/g, '')
  if (q.length < 3) return false
  return normalizeForMatch(pageText).includes(q)
}

/** A time of day in hours (7.5) written as "7:30", "07:30", "7.30" or "7,30 h". */
export function timeInText(hours: number, text: string): boolean {
  const h = Math.floor(hours)
  const m = Math.round((hours - h) * 60)
  const mm = String(m).padStart(2, '0')
  return new RegExp(`(^|[^\\d])0?${h}[:.,]${mm}([^\\d]|$)`).test(text) || (m === 0 && numberInText(h, text))
}

/** Numbers written in a text: "32", "1,50", "1.5", "1 200", "1.200,50". */
export function numbersInText(text: string): number[] {
  const out: number[] = []
  for (const m of normalizeForMatch(text).matchAll(/\d{1,3}(?:[ .]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/g)) {
    const raw = m[0]
    const grouped = /^\d{1,3}(?:[ .]\d{3})+(?:,\d+)?$/.test(raw) && (raw.includes(' ') || raw.includes(','))
    const n = grouped ? Number(raw.replace(/[ .]/g, '').replace(',', '.')) : Number(raw.replace(',', '.'))
    if (Number.isFinite(n)) out.push(n)
  }
  return out
}

/** The quote states this number (by value, any common Slovak notation). */
export function numberInText(n: number, text: string): boolean {
  return numbersInText(text).some((x) => Math.abs(x - n) < 1e-9)
}

function validValue(a: AttributeDefinition, v: unknown): v is AttributeValue {
  switch (a.valueType) {
    case 'bool':
      return typeof v === 'boolean'
    case 'number':
      return typeof v === 'number' && Number.isFinite(v) && v >= 0
    case 'enum':
      return typeof v === 'string' && (a.enumOptions ?? []).some((o) => o.value === v)
    case 'text':
      return typeof v === 'string' && v.trim().length > 0 && v.length <= 300
  }
}

export function validateSuggestions(
  items: readonly ExtractedAttribute[],
  attributes: readonly AttributeDefinition[],
  pages: readonly { url: string; text: string }[],
): ValidationResult {
  const byKey = new Map(attributes.map((a) => [a.key, a]))
  const pageByUrl = new Map(pages.map((p) => [p.url, p]))
  const kept = new Map<string, ValidSuggestion>()
  const dropped: ValidationResult['dropped'] = []
  const drop = (i: ExtractedAttribute, reason: DropReason) => dropped.push({ key: i.key, reason, value: i.value, quote: i.evidence_quote })

  for (const item of items) {
    const attr = byKey.get(item.key)
    if (!attr) {
      drop(item, 'unknown_attribute')
      continue
    }
    if (!validValue(attr, item.value)) {
      drop(item, 'invalid_value')
      continue
    }
    // The quote may be on another fetched page than claimed; accept and fix the URL.
    const claimed = pageByUrl.get(item.source_url)
    const page = claimed && quoteOccurs(item.evidence_quote, claimed.text) ? claimed : pages.find((p) => quoteOccurs(item.evidence_quote, p.text))
    if (!page) {
      drop(item, claimed ? 'quote_not_found' : 'unknown_source')
      continue
    }
    const numberOk = attr.unit === 'h' ? timeInText(item.value as number, item.evidence_quote) : numberInText(item.value as number, item.evidence_quote)
    if (attr.valueType === 'number' && !numberOk) {
      drop(item, 'number_not_in_quote')
      continue
    }
    const suggestion: ValidSuggestion = {
      key: item.key,
      value: item.value,
      detail: item.detail?.trim() ? item.detail.trim().slice(0, 160) : null,
      evidenceQuote: item.evidence_quote.trim(),
      sourceUrl: page.url,
      confidence: Math.min(1, Math.max(0, item.confidence)),
    }
    const prev = kept.get(item.key)
    if (prev) {
      if (suggestion.confidence > prev.confidence) {
        kept.set(item.key, suggestion)
        dropped.push({ key: prev.key, reason: 'duplicate', value: prev.value, quote: prev.evidenceQuote })
      } else drop(item, 'duplicate')
      continue
    }
    kept.set(item.key, suggestion)
  }
  return { kept: [...kept.values()], dropped }
}

/**
 * Package prices ("od 264 € / osoba / 2 noci") are not a room price per
 * night; models map them wrongly (bake-off 2026-09-28), so they are dropped.
 */
export function isPackagePrice(quote: string): boolean {
  const q = normalizeForMatch(quote)
  const perPerson = /\/\s*os(\.|ob)|na osobu|za osobu|per person|\bosoba\b/.test(q)
  const multiNight = /\b([2-9]|\d{2,})\s*(noc|noci|nocí|nocami|nights)\b/.test(q)
  return perPerson || multiNight
}

export function validatePricing(items: readonly ExtractedPricing[], pages: readonly { url: string; text: string }[]) {
  const kept: (ExtractedPricing & { source_url: string })[] = []
  const dropped: { item: ExtractedPricing; reason: 'quote_not_found' | 'number_not_in_quote' | 'invalid' | 'package_price' }[] = []
  for (const item of items) {
    const page = pages.find((p) => p.url === item.source_url && quoteOccurs(item.evidence_quote, p.text)) ?? pages.find((p) => quoteOccurs(item.evidence_quote, p.text))
    if (!page) {
      dropped.push({ item, reason: 'quote_not_found' })
      continue
    }
    if (!(item.base_price_2_adults_night > 0)) {
      dropped.push({ item, reason: 'invalid' })
      continue
    }
    if (isPackagePrice(item.evidence_quote)) {
      dropped.push({ item, reason: 'package_price' })
      continue
    }
    if (!numberInText(item.base_price_2_adults_night, item.evidence_quote)) {
      dropped.push({ item, reason: 'number_not_in_quote' })
      continue
    }
    kept.push({ ...item, source_url: page.url })
  }
  return { kept, dropped }
}
