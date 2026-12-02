// Surroundings of real hotels from OpenStreetMap (import phase 2): distances to a pharmacy, grocery,
// station, emergency and paediatrician, public transport, attractions and
// kids' ski lifts. Results are suggestions (origin 'osm'); an editor approves
// them in /admin/okolie. Dry run by default.
//
//   npm run enrich:osm -- --region liptov [--apply] [--env-file .env.local]
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.

import { createClient } from '@supabase/supabase-js'
import type { Database, Json } from '../../src/lib/supabase/database.types'
import { buildSurroundingsQuery, classifyPoi, surroundingsSuggestions, type Poi, type SurroundingsKey } from '../../src/lib/import/surroundings'
import { chunks, fetchOverpass, selectAll } from './overpass-client'

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? undefined : process.argv[i + 1]
}

process.loadEnvFile(arg('env-file') ?? '.env.local')
const apply = process.argv.includes('--apply')
const regionSlug = arg('region')
if (!regionSlug) throw new Error('--region <slug> is required')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')
const db = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
const FILTER_CHUNK = 100
const INSERT_CHUNK = 500

type Row = Database['public']['Tables']['attribute_suggestions']['Insert']

async function main() {
  console.log(`${apply ? 'APPLY' : 'dry run'} · region ${regionSlug} · ${new URL(url!).host}`)
  const { data: region, error } = await db.from('regions').select('id, name').eq('slug', regionSlug!).maybeSingle()
  if (error) throw error
  if (!region) throw new Error(`Region ${regionSlug} not found`)

  const hotels = (
    await selectAll((from, to) =>
      db.from('hotels').select('id, name, lat, lng').eq('region_id', region.id).eq('is_demo', false).order('id').range(from, to),
    )
  ).filter((h): h is typeof h & { lat: number; lng: number } => h.lat !== null && h.lng !== null)
  if (!hotels.length) {
    console.log('No real hotels with a location in this region.')
    return
  }

  const bounds = {
    north: Math.max(...hotels.map((h) => h.lat)),
    south: Math.min(...hotels.map((h) => h.lat)),
    east: Math.max(...hotels.map((h) => h.lng)),
    west: Math.min(...hotels.map((h) => h.lng)),
  }
  const pois = (await fetchOverpass(buildSurroundingsQuery(bounds))).map(classifyPoi).filter((p): p is Poi => p !== null)
  const poiCounts = Object.entries(Object.groupBy(pois, (p) => p.kind)).map(([k, v]) => `${k} ${v?.length ?? 0}`)
  console.log(`OSM: ${pois.length} POIs (${poiCounts.join(', ')}) · ${hotels.length} hotels`)

  const { data: attributes, error: attrError } = await db.from('attributes').select('id, key')
  if (attrError) throw attrError
  const attributeId = new Map(attributes.map((a) => [a.key, a.id]))

  // Current values: never suggest over another source, nor repeat an equal OSM value.
  const hotelIds = hotels.map((h) => h.id)
  const current = new Map<string, { source: string; value: Json | null }>()
  for (const part of chunks(hotelIds, FILTER_CHUNK)) {
    const rows = await selectAll((from, to) =>
      db.from('hotel_attributes').select('hotel_id, attribute_id, source, value').in('hotel_id', part).not('value', 'is', null).order('hotel_id').order('attribute_id').range(from, to),
    )
    for (const r of rows) current.set(`${r.hotel_id}:${r.attribute_id}`, { source: r.source, value: r.value })
  }
  // Values an editor already rejected are not suggested again.
  const rejected = new Set<string>()
  for (const part of chunks(hotelIds, FILTER_CHUNK)) {
    const rows = await selectAll((from, to) =>
      db.from('attribute_suggestions').select('id, hotel_id, attribute_id, value').in('hotel_id', part).eq('origin', 'osm').eq('status', 'rejected').order('id').range(from, to),
    )
    for (const r of rows) rejected.add(`${r.hotel_id}:${r.attribute_id}:${JSON.stringify(r.value)}`)
  }

  const inserts: Row[] = []
  const stats = new Map<SurroundingsKey, { suggested: number; skipped: number }>()
  for (const h of hotels) {
    for (const s of surroundingsSuggestions(h, pois)) {
      const attrId = attributeId.get(s.key)
      if (!attrId) throw new Error(`Attribute ${s.key} missing in the catalogue`)
      const stat = stats.get(s.key) ?? { suggested: 0, skipped: 0 }
      stats.set(s.key, stat)
      const existing = current.get(`${h.id}:${attrId}`)
      const wasRejected = rejected.has(`${h.id}:${attrId}:${JSON.stringify(s.value)}`)
      if (wasRejected || (existing && (existing.source !== 'osm' || JSON.stringify(existing.value) === JSON.stringify(s.value)))) {
        stat.skipped++
        continue
      }
      stat.suggested++
      inserts.push({
        hotel_id: h.id,
        attribute_id: attrId,
        origin: 'osm',
        run_id: null,
        value: s.value,
        detail: s.detail,
        evidence_quote: s.evidence,
        source_url: `https://www.openstreetmap.org/${s.sourceRef}`,
      })
    }
  }

  for (const [key, s] of stats) console.log(`  ${key.padEnd(20)} ${String(s.suggested).padStart(4)} suggested, ${s.skipped} already known or rejected`)
  const names = new Map(hotels.map((h) => [h.id, h.name]))
  for (const i of inserts.slice(0, 5)) console.log(`  e.g. ${names.get(i.hotel_id)}: ${JSON.stringify(i.value)} · ${i.detail ?? '–'} · ${i.evidence_quote}`)

  if (!apply) {
    console.log(`${inserts.length} suggestions. Nothing written. Run with --apply to store them.`)
    return
  }

  // A new run replaces OSM suggestions nobody has decided on yet.
  for (const part of chunks(hotelIds, FILTER_CHUNK)) {
    const { error: e } = await db.from('attribute_suggestions').delete().in('hotel_id', part).eq('origin', 'osm').eq('status', 'pending')
    if (e) throw e
  }
  for (const part of chunks(inserts, INSERT_CHUNK)) {
    const { error: e } = await db.from('attribute_suggestions').insert(part)
    if (e) throw e
  }
  console.log(`✓ ${inserts.length} suggestions stored · review in /admin/okolie?region=${regionSlug}`)
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
