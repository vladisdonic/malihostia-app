// OSM import of hotel candidates for one region.
// Fetches districts, municipalities and tourism=hotel|guest_house|chalet from
// Overpass, stores them in hotel_import_candidates and flags likely duplicates.
// Editors review the candidates in /admin/import. Dry run by default.
//
//   npm run import:osm -- --region liptov [--apply] [--env-file .env.local]
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. OVERPASS_URL
// overrides the public Overpass endpoint.

import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../src/lib/supabase/database.types'
import { computeDuplicates, type DuplicateFlags, type Matchable } from '../../src/lib/import/dedupe'
import { completeness } from '../../src/lib/import/locate'
import { normalizeWebsite } from '../../src/lib/import/osm-normalize'
import { buildOverpassQuery, prepareCandidates } from '../../src/lib/import/overpass'
import { planImport, type ResolvedCandidate, type StoredCandidate } from '../../src/lib/import/plan-import'
import { chunks, fetchOverpass, selectAll } from './overpass-client'
import { IMPORT_REGIONS } from './regions'

type CandidateRow = Database['public']['Tables']['hotel_import_candidates']['Row']

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? undefined : process.argv[i + 1]
}

process.loadEnvFile(arg('env-file') ?? '.env.local')
const apply = process.argv.includes('--apply')
const region = IMPORT_REGIONS.find((r) => r.slug === arg('region'))
if (!region) throw new Error(`--region is required, one of: ${IMPORT_REGIONS.map((r) => r.slug).join(', ')}`)

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')

const db = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
// Upserts go in the body; id filters go in the URL, so they stay small.
const UPSERT_CHUNK = 500
const FILTER_CHUNK = 100

function fromRow(r: CandidateRow): StoredCandidate {
  return {
    id: r.id,
    status: r.status,
    goneAt: r.gone_at,
    sourceRef: r.source_ref,
    name: r.name,
    propertyType: r.property_type as StoredCandidate['propertyType'],
    stars: r.stars,
    city: r.city,
    address: r.address,
    lat: r.lat,
    lng: r.lng,
    website: r.website,
    websiteDomain: r.website_domain,
    phone: r.phone,
    email: r.email,
    district: r.district,
    regionId: r.region_id,
    rawTags: r.raw_tags as Record<string, string>,
  }
}

function toRow(c: ResolvedCandidate, now: string) {
  return {
    source: 'osm',
    source_ref: c.sourceRef,
    name: c.name,
    property_type: c.propertyType,
    stars: c.stars,
    city: c.city,
    address: c.address,
    lat: c.lat,
    lng: c.lng,
    website: c.website,
    website_domain: c.websiteDomain,
    phone: c.phone,
    email: c.email,
    district: c.district,
    region_id: c.regionId,
    raw_tags: c.rawTags,
    last_seen_at: now,
    gone_at: null,
  }
}

async function ensureRegion(bounds: ReturnType<typeof prepareCandidates>['bounds']): Promise<string | null> {
  const { data: existing, error } = await db.from('regions').select('id, is_demo, geo_bounds').eq('slug', region!.slug).maybeSingle()
  if (error) throw error
  if (existing && !existing.is_demo) return existing.id
  if (!apply) {
    console.log(existing ? `· region ${region!.slug} is a demo region – --apply marks it as real` : `· region ${region!.slug} does not exist – --apply creates it`)
    return existing?.id ?? null
  }
  if (existing) {
    // The region is a real place; only the demo hotels in it are fictional (and hidden in production).
    const { error: e } = await db.from('regions').update({ is_demo: false, geo_bounds: existing.geo_bounds ?? bounds }).eq('id', existing.id)
    if (e) throw e
    console.log(`✓ region ${region!.slug} marked as real`)
    return existing.id
  }
  const { data: created, error: e } = await db
    .from('regions')
    .insert({ slug: region!.slug, name: region!.name, kind: 'turisticka_oblast', geo_bounds: bounds, is_demo: false })
    .select('id')
    .single()
  if (e) throw e
  console.log(`✓ region ${region!.slug} created`)
  return created.id
}

async function loadHotels(): Promise<Matchable[]> {
  const hotels = await selectAll((from, to) =>
    db.from('hotels').select('id, name, lat, lng, website').eq('is_demo', false).order('id').range(from, to),
  )
  return hotels.map((h) => ({
    id: h.id,
    name: h.name,
    lat: h.lat ?? Number.NaN,
    lng: h.lng ?? Number.NaN,
    websiteDomain: normalizeWebsite(h.website)?.domain ?? null,
  }))
}

function sameFlags(row: CandidateRow, f: DuplicateFlags): boolean {
  return row.duplicate_of === f.duplicateOf && row.match_hotel_id === f.matchHotelId && row.match_reason === f.matchReason
}

async function main() {
  console.log(`${apply ? 'APPLY' : 'dry run'} · region ${region!.slug} · ${new URL(url!).host}`)

  const elements = await fetchOverpass(buildOverpassQuery(region!.districts))
  const firstPass = prepareCandidates(elements, region!.districts, null)
  if (firstPass.missingDistricts.length) {
    throw new Error(`Districts not found in OSM: ${firstPass.missingDistricts.join(', ')} – fix scripts/import/regions.ts`)
  }
  const regionId = await ensureRegion(firstPass.bounds)
  const { candidates, skipped } = prepareCandidates(elements, region!.districts, regionId)

  const storedRows = await selectAll((from, to) =>
    db.from('hotel_import_candidates').select('*').eq('source', 'osm').order('id').range(from, to),
  )
  const fetchedRefs = new Set(candidates.map((c) => c.sourceRef))
  const scope = storedRows.filter((r) => (regionId !== null && r.region_id === regionId) || fetchedRefs.has(r.source_ref))
  const plan = planImport(candidates, scope.map(fromRow))

  console.log(
    `OSM: ${candidates.length} candidates (${skipped} skipped: other type, no name or outside the districts)\n` +
      `plan: +${plan.stats.inserted} new, ${plan.stats.updated} updated, ${plan.stats.unchanged} unchanged, ` +
      `${plan.stats.decided} already decided, ${plan.stats.gone} gone from OSM\n` +
      `without municipality: ${candidates.filter((c) => !c.city).length}, with website: ${candidates.filter((c) => c.website).length}`,
  )

  const hotels = await loadHotels()

  if (!apply) {
    const undecided = [
      ...scope.filter((r) => r.status === 'new' && fetchedRefs.has(r.source_ref)).map((r) => ({ ...fromRow(r), dismissed: r.duplicate_dismissed_at !== null })),
      ...plan.insert.map((c) => ({ ...c, id: c.sourceRef, dismissed: false })),
    ]
    const flags = computeDuplicates(
      undecided.map((c) => ({ ...c, completeness: completeness(c), duplicateDismissed: c.dismissed })),
      hotels,
    )
    const flagged = [...flags.values()].filter((f) => f.duplicateOf || f.matchHotelId).length
    console.log(`duplicates to review: ${flagged}\nNothing written. Run with --apply to store the candidates.`)
    return
  }

  const now = new Date().toISOString()
  const upserts = [...plan.insert, ...plan.update.map((u) => u.input)].map((c) => toRow(c, now))
  for (const part of chunks(upserts, UPSERT_CHUNK)) {
    const { error } = await db.from('hotel_import_candidates').upsert(part, { onConflict: 'source,source_ref' })
    if (error) throw error
  }
  for (const part of chunks(plan.touch, FILTER_CHUNK)) {
    const { error } = await db.from('hotel_import_candidates').update({ last_seen_at: now, gone_at: null }).in('id', part)
    if (error) throw error
  }
  for (const part of chunks(plan.gone, FILTER_CHUNK)) {
    const { error } = await db.from('hotel_import_candidates').update({ gone_at: now }).in('id', part)
    if (error) throw error
  }

  // Duplicate flags are recomputed over all undecided candidates of the region.
  const undecided = await selectAll((from, to) =>
    db.from('hotel_import_candidates').select('*').eq('region_id', regionId!).eq('status', 'new').is('gone_at', null).order('id').range(from, to),
  )
  const flags = computeDuplicates(
    undecided.map((r) => {
      const c = fromRow(r)
      return { ...c, completeness: completeness(c), duplicateDismissed: r.duplicate_dismissed_at !== null }
    }),
    hotels,
  )
  let changed = 0
  for (const row of undecided) {
    const f = flags.get(row.id)!
    if (sameFlags(row, f)) continue
    const { error } = await db
      .from('hotel_import_candidates')
      .update({ duplicate_of: f.duplicateOf, match_hotel_id: f.matchHotelId, match_reason: f.matchReason })
      .eq('id', row.id)
    if (error) throw error
    changed++
  }
  const flagged = [...flags.values()].filter((f) => f.duplicateOf || f.matchHotelId).length
  console.log(`✓ stored · duplicates to review: ${flagged} (${changed} flags changed)\nReview in /admin/import`)
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
