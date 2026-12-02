import 'server-only'
import { cache } from 'react'
import * as z from 'zod'
import { attributeFromRow } from '@/lib/domain/attributes'
import { AGE_BANDS, CATEGORY_KEYS, type AgeBand, type AttributeDefinition, type AttributeValue, type CategoryKey, type VerificationStatus } from '@/lib/domain/types'
import { captureError } from '@/lib/sentry/capture-error'
import { createPublicClient } from '@/lib/supabase/public'
import { parsePhotos, photoUrl } from './photos'

// Read model for public pages. Everything goes through the cookie-less anon
// client, so premium values never reach these pages (RLS), and the results
// can be cached (ISR).

export class CatalogUnavailableError extends Error {
  constructor(message = 'Catalog database is not configured') {
    super(message)
    this.name = 'CatalogUnavailableError'
  }
}

function db() {
  const client = createPublicClient()
  if (!client) throw new CatalogUnavailableError()
  return client
}

async function must<T>(label: string, p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p
  if (error) {
    await captureError(new Error(error.message), label)
    throw new CatalogUnavailableError(error.message)
  }
  return data as T
}

/** Exhaust bounded pages; never silently truncate sitemap/catalogue inputs. */
export async function readAll<T>(label: string, query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += 500) {
    const page = await must(label, query(from, from + 499))
    rows.push(...page)
    if (page.length < 500) return rows
  }
}

// ---- types -------------------------------------------------------------------

export interface BandScore {
  score: number | null
  coverage: number
  cappedBy: string[]
}

export type HotelScores = Record<AgeBand, BandScore>
export type CategoryScores = Record<AgeBand, Record<CategoryKey, { score: number | null; coverage: number }>>

export interface HotelSummary {
  id: string
  slug: string
  name: string
  isDemo: boolean
  address: string | null
  propertyType: string
  stars: number | null
  city: string
  region: { slug: string; name: string }
  lat: number | null
  lng: number | null
  priceFrom: number | null
  highlights: string[]
  warning: string | null
  petsAllowed: boolean | null
  vouchers: boolean | null
  scores: HotelScores
  rating: number | null
  reviewCount: number
  /** Known values of free attributes (key → value); Premium ones never arrive. */
  freeValues: Record<string, AttributeValue>
  /** Editor-uploaded photos (public bucket), first is the main one. */
  photos: { url: string; alt: string; credit: string }[]
  /** Premium filter values, only ever attached on dynamic pages for members. */
  premiumValues?: Record<string, AttributeValue>
  lastVerifiedAt: string | null
}

export interface RegionSummary {
  id: string
  slug: string
  name: string
  intro: string | null
  bounds: { north: number; south: number; east: number; west: number } | null
}

const emptyScores = (): HotelScores =>
  Object.fromEntries(AGE_BANDS.map((b) => [b, { score: null, coverage: 0, cappedBy: [] }])) as unknown as HotelScores

// ---- attributes -------------------------------------------------------------------

export const getAttributes = cache(async (): Promise<AttributeDefinition[]> => {
  const rows = await must(
    'catalog-attributes',
    db().from('attributes').select('key, category_key, label, help_text, value_type, unit, enum_options, normalizer, weights, dealbreaker, applies_when, is_premium, is_filterable, is_free_filter, review_question, sort').order('sort'),
  )
  return rows.map(attributeFromRow)
})

// ---- hotels --------------------------------------------------------------------

type HotelRow = {
  id: string
  slug: string
  name: string
  is_demo: boolean
  address: string | null
  property_type: string
  stars: number | null
  city: string
  lat: number | null
  lng: number | null
  price_from_eur: number | null
  highlights: string[]
  warning: string | null
  pets_allowed: boolean | null
  accepts_recreation_vouchers: boolean | null
  last_verified_at: string | null
  photos: unknown
  regions: { slug: string; name: string } | null
}

const HOTEL_COLUMNS =
  'id, slug, name, is_demo, address, property_type, stars, city, lat, lng, price_from_eur, highlights, warning, pets_allowed, accepts_recreation_vouchers, last_verified_at, photos, regions(slug, name)'

async function loadSummaries(rows: HotelRow[]): Promise<HotelSummary[]> {
  if (!rows.length) return []
  // Bound each joined query below PostgREST's row cap (20 × 71 attributes).
  // Only free values are selected, but page them independently as well.
  if (rows.length > 20) {
    const out: HotelSummary[] = []
    for (let i = 0; i < rows.length; i += 20) out.push(...await loadSummaries(rows.slice(i, i + 20)))
    return out
  }
  const ids = rows.map((r) => r.id)
  const client = db()
  const [scores, stats, freeRows] = await Promise.all([
    must(
      'catalog-hotel-scores',
      client.from('hotel_scores').select('hotel_id, age_band, score, coverage, capped_by').in('hotel_id', ids).is('category_key', null),
    ),
    must('catalog-review-stats', client.rpc('hotel_review_stats').in('hotel_id', ids)),
    readAll(
      'catalog-free-values',
      (from, to) => client
        .from('hotel_attributes')
        .select('hotel_id, value, attributes!inner(key, is_premium)')
        .in('hotel_id', ids)
        .eq('attributes.is_premium', false)
        .not('value', 'is', null)
        .order('hotel_id').order('attribute_id').range(from, to),
    ),
  ])

  const scoreMap = new Map<string, HotelScores>()
  for (const s of scores) {
    const entry = scoreMap.get(s.hotel_id) ?? emptyScores()
    entry[s.age_band as AgeBand] = { score: s.score, coverage: Number(s.coverage), cappedBy: s.capped_by }
    scoreMap.set(s.hotel_id, entry)
  }
  const statMap = new Map(stats.map((s) => [s.hotel_id, s]))
  const valueMap = new Map<string, Record<string, AttributeValue>>()
  for (const f of freeRows as unknown as { hotel_id: string; value: AttributeValue; attributes: { key: string } }[]) {
    const entry = valueMap.get(f.hotel_id) ?? {}
    entry[f.attributes.key] = f.value
    valueMap.set(f.hotel_id, entry)
  }

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    isDemo: r.is_demo,
    address: r.address,
    propertyType: r.property_type,
    stars: r.stars,
    city: r.city,
    region: r.regions ?? { slug: '', name: '' },
    lat: r.lat,
    lng: r.lng,
    priceFrom: r.price_from_eur === null ? null : Number(r.price_from_eur),
    highlights: r.highlights,
    warning: r.warning,
    petsAllowed: r.pets_allowed,
    vouchers: r.accepts_recreation_vouchers,
    scores: scoreMap.get(r.id) ?? emptyScores(),
    rating: statMap.get(r.id) ? Number(statMap.get(r.id)!.rating_avg) : null,
    reviewCount: statMap.get(r.id)?.review_count ?? 0,
    freeValues: valueMap.get(r.id) ?? {},
    photos: parsePhotos(r.photos).map((p) => ({ url: photoUrl(p.path), alt: p.alt, credit: p.credit })),
    lastVerifiedAt: r.last_verified_at,
  }))
}

/** Every published hotel (the catalogue is small enough to filter in memory). */
export const listHotels = cache(async (): Promise<HotelSummary[]> => {
  const rows = await readAll('catalog-hotels', (from, to) => db().from('hotels').select(HOTEL_COLUMNS).eq('status', 'published').order('name').order('id').range(from, to))
  return loadSummaries(rows as unknown as HotelRow[])
})

export async function listHotelsInRegion(regionSlug: string): Promise<HotelSummary[]> {
  return (await listHotels()).filter((h) => h.region.slug === regionSlug)
}

// ---- hotel detail ------------------------------------------------------------------

export interface ParameterView {
  key: string
  label: string
  value: AttributeValue | null
  detail: string | null
  verification: VerificationStatus
  verifiedAt: string | null
  reportsCount: number
  attribute: AttributeDefinition
}

export interface CategoryView {
  key: CategoryKey
  /** Free parameters, in catalogue order (Premium ones never arrive here). */
  parameters: ParameterView[]
  lockedCount: number
}

export interface ReviewView {
  id: string
  authorName: string | null
  stayMonth: string
  kidsAges: number[]
  text: string | null
  rating: number
  photos: string[]
}

export interface HotelDetail extends HotelSummary {
  shortDescription: string | null
  categoryScores: CategoryScores
  categories: CategoryView[]
  reviews: ReviewView[]
}

/** Columns for `buildCategories`; RLS decides which rows a client sees. */
export const HOTEL_VALUE_SELECT = 'value, detail, verification, verified_at, reports_count, attributes!inner(key)'

export type HotelValueRow = {
  value: AttributeValue | null
  detail: string | null
  verification: VerificationStatus
  verified_at: string | null
  reports_count: number
  attributes: { key: string }
}

/** Groups the visible values by category, in catalogue order. */
export function buildCategories(
  attributes: readonly AttributeDefinition[],
  values: readonly HotelValueRow[],
  lockedByCategory: ReadonlyMap<string, number>,
): CategoryView[] {
  const valueByKey = new Map(values.map((v) => [v.attributes.key, v]))
  return CATEGORY_KEYS.map((c) => ({
    key: c,
    parameters: attributes
      .filter((a) => a.categoryKey === c && valueByKey.has(a.key))
      .map((a) => {
        const v = valueByKey.get(a.key)!
        return {
          key: a.key,
          label: a.label,
          value: v.value,
          detail: v.detail,
          verification: v.verification,
          verifiedAt: v.verified_at,
          reportsCount: v.reports_count,
          attribute: a,
        }
      }),
    lockedCount: lockedByCategory.get(c) ?? 0,
  }))
}

export const getHotel = cache(async (slug: string): Promise<HotelDetail | null> => {
  const client = db()
  const row = await must('catalog-hotel', client.from('hotels').select(`${HOTEL_COLUMNS}, short_description`).eq('slug', slug).eq('status', 'published').maybeSingle())
  if (!row) return null
  const hotelRow = row as unknown as HotelRow & { short_description: string | null }
  const [summary] = await loadSummaries([hotelRow])

  const [attributes, values, categoryRows, locked, reviews] = await Promise.all([
    getAttributes(),
    must(
      'catalog-hotel-values',
      client
        .from('hotel_attributes')
        .select(HOTEL_VALUE_SELECT)
        .eq('hotel_id', hotelRow.id),
    ),
    must(
      'catalog-category-scores',
      client.from('hotel_scores').select('age_band, category_key, score, coverage').eq('hotel_id', hotelRow.id).not('category_key', 'is', null),
    ),
    must('catalog-locked-counts', client.rpc('hotel_locked_counts', { p_hotel_id: hotelRow.id })),
    must('catalog-reviews', client.rpc('hotel_published_reviews', { p_hotel_id: hotelRow.id })),
  ])

  const categories = buildCategories(
    attributes,
    values as unknown as HotelValueRow[],
    new Map(locked.map((l) => [l.category_key, l.locked_count])),
  )

  const categoryScores = Object.fromEntries(
    AGE_BANDS.map((b) => [b, Object.fromEntries(CATEGORY_KEYS.map((c) => [c, { score: null, coverage: 0 }]))]),
  ) as unknown as CategoryScores
  for (const s of categoryRows) {
    categoryScores[s.age_band as AgeBand][s.category_key as CategoryKey] = { score: s.score, coverage: Number(s.coverage) }
  }

  return {
    ...summary,
    shortDescription: hotelRow.short_description,
    categoryScores,
    categories,
    reviews: reviews.map((r) => ({
      id: r.id,
      authorName: r.author_name,
      stayMonth: r.stay_month,
      kidsAges: r.kids_ages,
      text: r.text,
      rating: r.rating,
      photos: z
        .array(z.object({ path: z.string() }))
        .catch([])
        .parse(r.photos ?? [])
        .map((p) => photoUrl(p.path, 'review-photos')),
    })),
  }
})

// ---- regions and collections ------------------------------------------------------------

export const listRegions = cache(async (): Promise<RegionSummary[]> => {
  const rows = await must('catalog-regions', db().from('regions').select('id, slug, name, intro_md, geo_bounds').order('name'))
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    intro: r.intro_md,
    bounds: r.geo_bounds as RegionSummary['bounds'],
  }))
})

export async function getRegion(slug: string): Promise<RegionSummary | null> {
  return (await listRegions()).find((r) => r.slug === slug) ?? null
}

export interface CollectionFilter {
  /** Free attributes that must be true. */
  attributes?: string[]
  /** Free numeric attributes with a maximum, e.g. { train_station_min: 10 }. */
  max?: Record<string, number>
  pets?: boolean
  vouchers?: boolean
  /** Rank by this band instead of the family's. */
  band?: AgeBand
}

export interface CollectionView {
  slug: string
  title: string
  intro: string | null
  filter: CollectionFilter
}

export const listCollections = cache(async (): Promise<CollectionView[]> => {
  const rows = await must(
    'catalog-collections',
    db().from('collections').select('slug, title, intro_md, filter_definition').eq('is_published', true).order('sort'),
  )
  return rows.map((c) => ({ slug: c.slug, title: c.title, intro: c.intro_md, filter: c.filter_definition as CollectionFilter }))
})

export async function getCollection(slug: string): Promise<CollectionView | null> {
  return (await listCollections()).find((c) => c.slug === slug) ?? null
}

export interface QuoteView {
  text: string
  authorName: string | null
  kidsAges: number[]
  hotelName: string
  hotelSlug: string
}

/** Latest published parent reviews with text, across hotels. */
export const listRecentQuotes = cache(async (limit = 3): Promise<QuoteView[]> => {
  const hotels = (await listHotels()).filter((h) => h.reviewCount > 0)
  const client = db()
  const perHotel = await Promise.all(
    hotels.map(async (h) => {
      const rows = await must('catalog-quotes', client.rpc('hotel_published_reviews', { p_hotel_id: h.id }))
      return rows
        .filter((r) => r.text)
        .map((r) => ({ text: r.text!, authorName: r.author_name, kidsAges: r.kids_ages, hotelName: h.name, hotelSlug: h.slug, at: r.published_at ?? '' }))
    }),
  )
  return perHotel
    .flat()
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit)
    .map((q) => ({ text: q.text, authorName: q.authorName, kidsAges: q.kidsAges, hotelName: q.hotelName, hotelSlug: q.hotelSlug }))
})
