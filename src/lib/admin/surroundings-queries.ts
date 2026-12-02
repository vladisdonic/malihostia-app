import 'server-only'
import { attributeFromRow } from '@/lib/domain/attributes'
import type { AttributeDefinition, AttributeSource, AttributeValue } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'

// Pending OSM surroundings suggestions of one region, read through the
// editor's client (RLS: only editors see attribute_suggestions).

export interface SurroundingsRow {
  id: string
  hotelId: string
  hotelName: string
  attribute: AttributeDefinition
  value: AttributeValue | null
  detail: string | null
  evidence: string | null
  sourceUrl: string | null
  current: { value: AttributeValue | null; detail: string | null; source: AttributeSource } | null
}

export interface SurroundingsQueue {
  regions: { id: string; name: string; pending: number }[]
  regionId: string | null
  rows: SurroundingsRow[]
}

const PAGE = 1000

export async function listSurroundingsSuggestions(regionId: string | undefined): Promise<SurroundingsQueue> {
  const supabase = await createClient()

  // Pending counts per region (one id + region per suggestion, paged past the 1000-row cap).
  const counts = new Map<string, number>()
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('attribute_suggestions')
      .select('id, hotels!inner(region_id)')
      .eq('origin', 'osm')
      .eq('status', 'pending')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw new Error(`surroundings counts: ${error.message}`)
    for (const r of data) counts.set(r.hotels.region_id, (counts.get(r.hotels.region_id) ?? 0) + 1)
    if (data.length < PAGE) break
  }
  const { data: regionRows, error: regionError } = await supabase.from('regions').select('id, name').in('id', [...counts.keys()]).order('name')
  if (regionError) throw new Error(`surroundings regions: ${regionError.message}`)
  const regions = regionRows.map((r) => ({ id: r.id, name: r.name, pending: counts.get(r.id) ?? 0 }))
  const selected = regions.find((r) => r.id === regionId)?.id ?? regions[0]?.id ?? null
  if (!selected) return { regions, regionId: null, rows: [] }

  const suggestions = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('attribute_suggestions')
      .select('id, hotel_id, attribute_id, value, detail, evidence_quote, source_url, hotels!inner(name, region_id), attributes!inner(*)')
      .eq('origin', 'osm')
      .eq('status', 'pending')
      .eq('hotels.region_id', selected)
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw new Error(`surroundings suggestions: ${error.message}`)
    suggestions.push(...data)
    if (data.length < PAGE) break
  }

  const hotelIds = [...new Set(suggestions.map((s) => s.hotel_id))]
  const current = new Map<string, SurroundingsRow['current']>()
  for (let i = 0; i < hotelIds.length; i += 100) {
    const { data, error } = await supabase
      .from('hotel_attributes')
      .select('hotel_id, attribute_id, value, detail, source')
      .in('hotel_id', hotelIds.slice(i, i + 100))
      .in('attribute_id', [...new Set(suggestions.map((s) => s.attribute_id))])
    if (error) throw new Error(`surroundings current: ${error.message}`)
    for (const r of data) current.set(`${r.hotel_id}:${r.attribute_id}`, { value: r.value as AttributeValue | null, detail: r.detail, source: r.source })
  }

  const order = new Map(suggestions.map((s) => [s.id, s.attributes.sort]))
  const rows = suggestions
    .map(
      (s): SurroundingsRow => ({
        id: s.id,
        hotelId: s.hotel_id,
        hotelName: s.hotels.name,
        attribute: attributeFromRow(s.attributes),
        value: s.value as AttributeValue | null,
        detail: s.detail,
        evidence: s.evidence_quote,
        sourceUrl: s.source_url,
        current: current.get(`${s.hotel_id}:${s.attribute_id}`) ?? null,
      }),
    )
    .sort((a, b) => a.hotelName.localeCompare(b.hotelName, 'sk') || order.get(a.id)! - order.get(b.id)!)
  return { regions, regionId: selected, rows }
}
