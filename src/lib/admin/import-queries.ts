import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { ilikePattern } from './ilike'

// Review queue of OSM import candidates, read through the editor's own client
// (RLS: only editors see hotel_import_candidates).

export const IMPORT_PAGE_SIZE = 100

export type ImportStatus = 'new' | 'created' | 'linked' | 'rejected'
export type ImportPropertyType = 'hotel' | 'penzion' | 'chata'

export interface ImportFilters {
  regionId?: string
  type?: ImportPropertyType
  web?: 's' | 'bez'
  status: ImportStatus
  duplicatesOnly: boolean
  q?: string
  page: number
}

export interface ImportCandidateRow {
  id: string
  sourceRef: string
  name: string
  propertyType: ImportPropertyType
  stars: number | null
  city: string | null
  district: string | null
  region: string | null
  hasRegion: boolean
  website: string | null
  websiteDomain: string | null
  phone: string | null
  status: ImportStatus
  gone: boolean
  duplicateOf: { id: string; name: string } | null
  matchHotel: { id: string; name: string } | null
  matchReason: 'domain' | 'name_distance' | null
  hotelId: string | null
  /** Ready for "create as draft": undecided, still in OSM, placed, not flagged. */
  creatable: boolean
}

export interface ImportPage {
  rows: ImportCandidateRow[]
  total: number
  regions: { id: string; name: string }[]
}

type Row = {
  id: string
  source_ref: string
  name: string
  property_type: string
  stars: number | null
  city: string | null
  district: string | null
  region_id: string | null
  website: string | null
  website_domain: string | null
  phone: string | null
  status: ImportStatus
  gone_at: string | null
  match_reason: string | null
  hotel_id: string | null
  regions: { name: string } | null
  primary: { id: string; name: string } | null
  match: { id: string; name: string } | null
}

const COLUMNS =
  'id, source_ref, name, property_type, stars, city, district, region_id, website, website_domain, phone, status, gone_at, match_reason, hotel_id, regions(name), primary:duplicate_of(id, name), match:hotels!match_hotel_id(id, name)'

export async function listImportCandidates(f: ImportFilters): Promise<ImportPage> {
  const supabase = await createClient()
  const filtered = (head: boolean) => {
    let query = supabase.from('hotel_import_candidates').select(COLUMNS, { count: 'exact', head }).eq('status', f.status)
    if (f.regionId) query = query.eq('region_id', f.regionId)
    if (f.type) query = query.eq('property_type', f.type)
    if (f.web === 's') query = query.eq('has_website', true)
    if (f.web === 'bez') query = query.eq('has_website', false)
    if (f.duplicatesOnly) query = query.or('duplicate_of.not.is.null,match_hotel_id.not.is.null')
    if (f.q?.trim()) query = query.ilike('name', ilikePattern(f.q.trim()))
    return query
  }

  const from = (f.page - 1) * IMPORT_PAGE_SIZE
  const [candidates, regions] = await Promise.all([
    filtered(false)
      .order('has_website', { ascending: false })
      .order('name')
      .order('id')
      .range(from, from + IMPORT_PAGE_SIZE - 1),
    supabase.from('regions').select('id, name').order('name'),
  ])
  if (regions.error) throw new Error(`regions: ${regions.error.message}`)
  if (candidates.error?.code === 'PGRST103') {
    // Page past the end (stale link, candidates decided meanwhile): empty page, real total.
    const head = await filtered(true)
    if (head.error) throw new Error(`hotel_import_candidates: ${head.error.message}`)
    return { rows: [], total: head.count ?? 0, regions: regions.data }
  }
  if (candidates.error) throw new Error(`hotel_import_candidates: ${candidates.error.message}`)

  const rows = (candidates.data as unknown as Row[]).map((r): ImportCandidateRow => {
    const flagged = r.primary !== null || r.match !== null
    return {
      id: r.id,
      sourceRef: r.source_ref,
      name: r.name,
      propertyType: r.property_type as ImportPropertyType,
      stars: r.stars,
      city: r.city,
      district: r.district,
      region: r.regions?.name ?? null,
      hasRegion: r.region_id !== null,
      website: r.website,
      websiteDomain: r.website_domain,
      phone: r.phone,
      status: r.status,
      gone: r.gone_at !== null,
      duplicateOf: r.primary,
      matchHotel: r.match,
      matchReason: r.match_reason === 'domain' || r.match_reason === 'name_distance' ? r.match_reason : null,
      hotelId: r.hotel_id,
      creatable: r.status === 'new' && r.gone_at === null && r.region_id !== null && r.city !== null && !flagged,
    }
  })
  return { rows, total: candidates.count ?? rows.length, regions: regions.data }
}
