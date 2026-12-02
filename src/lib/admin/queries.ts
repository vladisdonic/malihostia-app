import 'server-only'
import { attributeFromRow } from '@/lib/domain/attributes'
import { AGE_BANDS, type AgeBand, type AttributeDefinition, type AttributeSource, type AttributeValue, type VerificationStatus } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'
import { ilikePattern } from './ilike'
import type { SuggestionOrigin } from './suggestion-target'
import { effectiveMethodologyVersion } from './rescore'

// Read model of the admin, through the editor's own client (RLS: editors see
// drafts, AI runs and suggestions; nobody else does).

export interface AdminHotelRow {
  id: string
  slug: string
  name: string
  city: string
  region: string
  status: 'draft' | 'published' | 'hidden'
  isDemo: boolean
  coverage: number
  lastVerifiedAt: string | null
  pending: number
}

export const ADMIN_HOTELS_PAGE_SIZE = 100

export interface AdminHotelFilters {
  q?: string
  status?: 'draft' | 'published' | 'hidden'
  /** Only hotels with coverage below this share (0–1). */
  coverageBelow?: number
  /** Only hotels never verified or verified more than this many days ago. */
  verifiedOlderThanDays?: number
  /** 1-based page of ADMIN_HOTELS_PAGE_SIZE rows. */
  page: number
}

export interface AdminHotelPage {
  rows: AdminHotelRow[]
  total: number
}

async function db() {
  return createClient()
}

// Filters and pages in SQL over the admin_hotel_list view (security_invoker,
// so the editor's RLS applies); a single unfiltered select would be cut off
// at PostgREST's 1000-row limit once the OSM import adds draft hotels.
export async function listAdminHotels(filters: AdminHotelFilters): Promise<AdminHotelPage> {
  const supabase = await db()
  const filtered = (head: boolean) => {
    let query = supabase
      .from('admin_hotel_list')
      .select('id, slug, name, city, status, is_demo, last_verified_at, region_name, coverage, pending', { count: 'exact', head })
    const q = filters.q?.trim()
    if (q) {
      const pattern = ilikePattern(q)
      query = query.or(`name.ilike.${pattern},city.ilike.${pattern}`)
    }
    if (filters.status) query = query.eq('status', filters.status)
    if (filters.coverageBelow !== undefined) query = query.lt('coverage', filters.coverageBelow)
    if (filters.verifiedOlderThanDays !== undefined) {
      const cutoff = new Date(Date.now() - filters.verifiedOlderThanDays * 86_400_000).toISOString()
      query = query.or(`last_verified_at.is.null,last_verified_at.lt."${cutoff}"`)
    }
    return query
  }

  const from = (filters.page - 1) * ADMIN_HOTELS_PAGE_SIZE
  const { data, error, count } = await filtered(false)
    .order('name')
    .order('id')
    .range(from, from + ADMIN_HOTELS_PAGE_SIZE - 1)
  if (error?.code === 'PGRST103') {
    // Page past the end (stale link, filter narrowed): empty page, real total.
    const head = await filtered(true)
    if (head.error) throw new Error(`admin_hotel_list: ${head.error.message}`)
    return { rows: [], total: head.count ?? 0 }
  }
  if (error) throw new Error(`admin_hotel_list: ${error.message}`)

  const rows = data.map(
    (h): AdminHotelRow => ({
      id: h.id ?? '',
      slug: h.slug ?? '',
      name: h.name ?? '',
      city: h.city ?? '',
      region: h.region_name ?? '',
      status: h.status ?? 'draft',
      isDemo: h.is_demo ?? false,
      coverage: h.coverage ?? 0,
      lastVerifiedAt: h.last_verified_at,
      pending: h.pending ?? 0,
    }),
  )
  return { rows, total: count ?? rows.length }
}

export async function listRegionsForAdmin(): Promise<{ id: string; name: string }[]> {
  const supabase = await db()
  const { data, error } = await supabase.from('regions').select('id, name').order('name')
  if (error) throw new Error(error.message)
  return data
}

export interface AdminValue {
  value: AttributeValue | null
  detail: string | null
  source: AttributeSource
  verification: VerificationStatus
  evidenceUrl: string | null
  evidenceQuote: string | null
  verifiedAt: string | null
}

export interface AdminSuggestion {
  id: string
  key: string
  origin: SuggestionOrigin
  value: AttributeValue | null
  detail: string | null
  evidenceQuote: string | null
  sourceUrl: string | null
  confidence: number | null
}

export interface AdminPricingSuggestion {
  id: string
  rule: Record<string, unknown>
  evidenceQuote: string
  sourceUrl: string
}

export interface AdminRun {
  id: string
  status: string
  model: string | null
  error: string | null
  costUsd: number | null
  createdAt: string
  pages: { url: string; title: string; chars: number }[]
  dropped: { key: string; reason: string; quote: string }[]
}

export async function getAdminHotel(id: string) {
  const supabase = await db()
  const { data: hotel, error } = await supabase.from('hotels').select('*, regions(name, slug)').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!hotel) return null
  const [attrs, values, suggestions, runs, rules, priceSuggestions, scores, questionnaires] = await Promise.all([
    supabase.from('attributes').select('id, key, category_key, label, help_text, value_type, unit, enum_options, normalizer, weights, dealbreaker, applies_when, is_premium, is_filterable, is_free_filter, review_question, sort').order('sort'),
    supabase.from('hotel_attributes').select('value, detail, source, verification, evidence_url, evidence_quote, verified_at, attributes!inner(key)').eq('hotel_id', id),
    supabase.from('attribute_suggestions').select('id, origin, value, detail, evidence_quote, source_url, confidence, attributes!inner(key, sort)').eq('hotel_id', id).eq('status', 'pending'),
    supabase.from('ai_extraction_runs').select('id, status, model, error, cost_usd, created_at, pages, dropped').eq('hotel_id', id).order('created_at', { ascending: false }).limit(3),
    supabase.from('pricing_rules').select('id, season_from, season_to, room_type, base_price_2_adults_night, board, extra_adult_price, min_nights, child_rules, source').eq('hotel_id', id).order('season_from'),
    supabase.from('pricing_rule_suggestions').select('id, rule, evidence_quote, source_url').eq('hotel_id', id).eq('status', 'pending').order('created_at'),
    supabase.from('hotel_scores').select('age_band, score, coverage').eq('hotel_id', id).is('category_key', null),
    supabase.from('hotel_questionnaires').select('email, sent_at, opened_at, submitted_at, expires_at').eq('hotel_id', id).order('sent_at', { ascending: false }).limit(1),
  ])
  if (attrs.error) throw new Error(attrs.error.message)
  const attributes: (AttributeDefinition & { id: string })[] = attrs.data.map((r) => ({ ...attributeFromRow(r), id: r.id }))
  const valueByKey = new Map<string, AdminValue>()
  for (const v of (values.data ?? []) as unknown as { value: AttributeValue | null; detail: string | null; source: AdminValue['source']; verification: VerificationStatus; evidence_url: string | null; evidence_quote: string | null; verified_at: string | null; attributes: { key: string } }[]) {
    valueByKey.set(v.attributes.key, {
      value: v.value,
      detail: v.detail,
      source: v.source,
      verification: v.verification,
      evidenceUrl: v.evidence_url,
      evidenceQuote: v.evidence_quote,
      verifiedAt: v.verified_at,
    })
  }
  const bandScores = Object.fromEntries(AGE_BANDS.map((b) => [b, { score: null as number | null, coverage: 0 }])) as Record<AgeBand, { score: number | null; coverage: number }>
  for (const s of scores.data ?? []) bandScores[s.age_band as AgeBand] = { score: s.score, coverage: Number(s.coverage) }

  return {
    hotel,
    attributes,
    values: valueByKey,
    suggestions: ((suggestions.data ?? []) as unknown as { id: string; origin: SuggestionOrigin; value: AttributeValue | null; detail: string | null; evidence_quote: string | null; source_url: string | null; confidence: number | null; attributes: { key: string; sort: number } }[])
      .sort((a, b) => a.attributes.sort - b.attributes.sort)
      .map<AdminSuggestion>((s) => ({ id: s.id, key: s.attributes.key, origin: s.origin, value: s.value, detail: s.detail, evidenceQuote: s.evidence_quote, sourceUrl: s.source_url, confidence: s.confidence === null ? null : Number(s.confidence) })),
    runs: (runs.data ?? []).map<AdminRun>((r) => ({
      id: r.id,
      status: r.status,
      model: r.model,
      error: r.error,
      costUsd: r.cost_usd === null ? null : Number(r.cost_usd),
      createdAt: r.created_at,
      pages: (r.pages as AdminRun['pages']) ?? [],
      dropped: (r.dropped as AdminRun['dropped']) ?? [],
    })),
    rules: rules.data ?? [],
    priceSuggestions: (priceSuggestions.data ?? []).map<AdminPricingSuggestion>((p) => ({ id: p.id, rule: p.rule as Record<string, unknown>, evidenceQuote: p.evidence_quote, sourceUrl: p.source_url })),
    bandScores,
    questionnaire: questionnaires.data?.[0] ?? null,
  }
}

export type AdminHotel = NonNullable<Awaited<ReturnType<typeof getAdminHotel>>>

export async function getMethodology() {
  const supabase = await db()
  const [attrs, changes, version] = await Promise.all([
    supabase.from('attributes').select('id, key, category_key, label, help_text, value_type, unit, enum_options, normalizer, weights, dealbreaker, applies_when, is_premium, is_filterable, is_free_filter, review_question, sort').order('sort'),
    supabase.from('methodology_changes').select('id, before, after, note, created_at, attributes!inner(key, label)').order('created_at', { ascending: false }).limit(30),
    effectiveMethodologyVersion(),
  ])
  if (attrs.error) throw new Error(attrs.error.message)
  return {
    attributes: attrs.data.map((r) => ({ ...attributeFromRow(r), id: r.id })),
    changes: (changes.data ?? []) as unknown as { id: number; before: unknown; after: unknown; note: string | null; created_at: string; attributes: { key: string; label: string } }[],
    version,
  }
}
