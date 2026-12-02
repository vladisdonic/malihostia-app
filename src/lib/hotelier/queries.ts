import 'server-only'
import { hotelValues, loadAttributesFresh } from '@/lib/admin/rescore'
import { slovakDate } from '@/lib/format/sk'
import { AGE_BANDS, type AgeBand, type AttributeDefinition } from '@/lib/domain/types'
import { createAdminClient } from '@/lib/supabase/admin'
import { websiteHost } from './claim'
import { dataGaps, type DataGap } from './gaps'
import { compareWithRegion, fillDays, totals, weeks, windowStart, type BandComparison, type DayStats } from './stats'

// Read model of the hotelier area. The service role is used after the
// caller's ownership is checked here: hoteliers do not have Premium, yet
// they need every parameter of their own hotel.

export interface ClaimableHotel {
  id: string
  slug: string
  name: string
  city: string
  region: string
  website: string | null
  host: string | null
  claimedBy: string | null
}

const HOTEL_COLUMNS = 'id, slug, name, city, website, claimed_by, regions(name)'

type HotelRow = { id: string; slug: string; name: string; city: string; website: string | null; claimed_by: string | null; regions: { name: string } | null }

function toClaimable(h: HotelRow): ClaimableHotel {
  return { id: h.id, slug: h.slug, name: h.name, city: h.city, region: h.regions?.name ?? '', website: h.website, host: websiteHost(h.website), claimedBy: h.claimed_by }
}

/** Published hotels by name or town (for the claim search). */
export async function searchClaimableHotels(q: string): Promise<ClaimableHotel[]> {
  const term = q.trim().replace(/[%_,()]/g, ' ').trim()
  if (term.length < 2) return []
  const { data, error } = await createAdminClient()
    .from('hotels')
    .select(HOTEL_COLUMNS)
    .eq('status', 'published')
    .or(`name.ilike.%${term}%,city.ilike.%${term}%`)
    .order('name')
    .limit(8)
  if (error) throw new Error(error.message)
  return (data as unknown as HotelRow[]).map(toClaimable)
}

export async function getClaimableHotel(id: string): Promise<ClaimableHotel | null> {
  const { data, error } = await createAdminClient().from('hotels').select(HOTEL_COLUMNS).eq('id', id).eq('status', 'published').maybeSingle()
  if (error) throw new Error(error.message)
  return data ? toClaimable(data as unknown as HotelRow) : null
}

export interface HotelierHome {
  owned: ClaimableHotel[]
  claims: { id: string; hotelName: string; status: 'pending' | 'rejected'; createdAt: string }[]
}

export async function getHotelierHome(userId: string): Promise<HotelierHome> {
  const db = createAdminClient()
  const [owned, claims] = await Promise.all([
    db.from('hotels').select(HOTEL_COLUMNS).eq('claimed_by', userId).order('name'),
    db.from('hotel_claims').select('id, status, created_at, hotels!inner(name)').eq('user_id', userId).in('status', ['pending', 'rejected']).order('created_at', { ascending: false }).limit(10),
  ])
  if (owned.error) throw new Error(owned.error.message)
  if (claims.error) throw new Error(claims.error.message)
  return {
    owned: (owned.data as unknown as HotelRow[]).map(toClaimable),
    claims: (claims.data as unknown as { id: string; status: 'pending' | 'rejected'; created_at: string; hotels: { name: string } }[]).map((c) => ({
      id: c.id,
      hotelName: c.hotels.name,
      status: c.status,
      createdAt: c.created_at,
    })),
  }
}

export interface GapView extends DataGap {
  question: string | null
  help: string | null
  valueType: AttributeDefinition['valueType']
  unit: string | null
  options: { value: string; label: string }[]
  pending: boolean
}

export interface HotelierDashboard {
  hotel: ClaimableHotel & { regionId: string; otherHotels: { id: string; name: string }[] }
  days: number
  from: string
  to: string
  series: DayStats[]
  totals: Omit<DayStats, 'day'>
  weeks: ReturnType<typeof weeks>
  bands: BandComparison[]
  regionHotels: number
  lowData: boolean
  gaps: GapView[]
  known: number
  parameters: number
}

type BandRecord = Record<AgeBand, number | null>
const emptyBands = (): BandRecord => Object.fromEntries(AGE_BANDS.map((b) => [b, null])) as BandRecord

/** Everything on the hotelier dashboard, or null when the user does not own the hotel. */
export async function getHotelierDashboard(hotelId: string, userId: string, days: 30 | 90): Promise<HotelierDashboard | null> {
  const db = createAdminClient()
  const { data: row, error } = await db.from('hotels').select(`${HOTEL_COLUMNS}, region_id`).eq('id', hotelId).maybeSingle()
  if (error) throw new Error(error.message)
  if (!row || row.claimed_by !== userId) return null
  const hotel = row as unknown as HotelRow & { region_id: string }

  const to = slovakDate(new Date())
  const from = windowStart(to, days)
  const [stats, peers, attributes, values, pending, others] = await Promise.all([
    db.from('hotel_stats_daily').select('day, views, saves, outbound_clicks').eq('hotel_id', hotelId).gte('day', from).lte('day', to),
    db.from('hotels').select('id', { count: 'exact', head: true }).eq('region_id', hotel.region_id).eq('status', 'published').neq('id', hotelId),
    loadAttributesFresh(),
    hotelValues(hotelId),
    db.from('hotel_edit_suggestions').select('attributes!inner(key)').eq('hotel_id', hotelId).eq('status', 'pending'),
    db.from('hotels').select('id, name').eq('claimed_by', userId).neq('id', hotelId).order('name'),
  ])
  if (stats.error) throw new Error(stats.error.message)
  if (peers.error) throw new Error(peers.error.message)
  if (pending.error) throw new Error(pending.error.message)
  if (others.error) throw new Error(others.error.message)

  // Four overall scores per hotel exceed PostgREST's row cap before the
  // hotel count does. Paginate scores directly instead of a capped IN list.
  const byHotel = new Map<string, BandRecord>()
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db.from('hotel_scores')
      .select('hotel_id, age_band, score, hotels!inner(region_id, status)')
      .is('category_key', null).eq('hotels.region_id', hotel.region_id).eq('hotels.status', 'published')
      .neq('hotel_id', hotelId).order('hotel_id').order('age_band').range(offset, offset + pageSize - 1)
    if (error) throw new Error(error.message)
    for (const s of data) {
      const rec = byHotel.get(s.hotel_id) ?? emptyBands()
      rec[s.age_band as AgeBand] = s.score
      byHotel.set(s.hotel_id, rec)
    }
    if (data.length < pageSize) break
  }
  const scores = await db.from('hotel_scores').select('age_band, score').is('category_key', null).eq('hotel_id', hotelId)
  if (scores.error) throw new Error(scores.error.message)
  const own = emptyBands()
  for (const s of scores.data) own[s.age_band as AgeBand] = s.score
  const region = [...byHotel.values()]

  const series = fillDays(
    stats.data.map((s) => ({ day: s.day, views: s.views, saves: s.saves, outbound: s.outbound_clicks })),
    from,
    to,
  )
  const pendingKeys = new Set(((pending.data ?? []) as unknown as { attributes: { key: string } }[]).map((p) => p.attributes.key))
  const { gaps, known } = dataGaps(attributes, values)
  const byKey = new Map(attributes.map((a) => [a.key, a]))

  return {
    hotel: { ...toClaimable(hotel), regionId: hotel.region_id, otherHotels: others.data ?? [] },
    days,
    from,
    to,
    series,
    totals: totals(series),
    weeks: weeks(series),
    bands: compareWithRegion(own, region, AGE_BANDS),
    regionHotels: peers.count ?? 0,
    lowData: AGE_BANDS.every((b) => own[b] === null),
    gaps: gaps.map((g) => {
      const a = byKey.get(g.key)!
      return {
        ...g,
        question: a.reviewQuestion ?? null,
        help: a.helpText ?? null,
        valueType: a.valueType,
        unit: a.unit ?? null,
        options: a.enumOptions ?? [],
        pending: pendingKeys.has(g.key),
      }
    }),
    known,
    parameters: attributes.length,
  }
}
