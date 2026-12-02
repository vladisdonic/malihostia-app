import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { rescoreHotels } from './rescore'
import { suggestionTarget, type SuggestionOrigin } from './suggestion-target'

// Approving suggestions (AI, OSM or a hotel questionnaire): writes the values
// through the editor's client (RLS is_editor()), marks the suggestions
// approved and rescores the affected hotels. Batched, so a whole region of
// OSM suggestions fits in one action. When several selected suggestions
// target the same hotel and parameter, the newest is approved and the
// others rejected.

const FILTER_CHUNK = 100
const UPSERT_CHUNK = 500

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

export async function applySuggestions(
  ids: string[],
  editorId: string,
  overrides?: { value: unknown; detail: string | null },
): Promise<{ error: string | null; approved: number }> {
  const supabase = await createClient()
  const rows = []
  for (const part of chunks(ids, FILTER_CHUNK)) {
    const { data, error } = await supabase
      .from('attribute_suggestions')
      .select('id, hotel_id, attribute_id, value, detail, evidence_quote, source_url, origin, created_at')
      .in('id', part)
      .eq('status', 'pending')
    if (error) return { error: error.message, approved: 0 }
    rows.push(...data)
  }
  if (!rows.length) return { error: null, approved: 0 }

  // One value per hotel and parameter: the newest suggestion wins.
  rows.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
  const winners = new Map(rows.map((s) => [`${s.hotel_id}:${s.attribute_id}`, s]))
  const approved = [...winners.values()]
  const superseded = rows.filter((s) => winners.get(`${s.hotel_id}:${s.attribute_id}`) !== s)
  const now = new Date().toISOString()
  const values = new Map(
    approved.map((s) => {
      const value = overrides ? overrides.value : s.value
      return [
        `${s.hotel_id}:${s.attribute_id}`,
        {
          hotel_id: s.hotel_id,
          attribute_id: s.attribute_id,
          value: value as never,
          detail: overrides ? overrides.detail : s.detail,
          ...suggestionTarget(s.origin as SuggestionOrigin, value),
          evidence_url: s.source_url,
          evidence_quote: s.evidence_quote,
          verified_at: value === null ? null : now,
          verified_by: value === null ? null : editorId,
        },
      ]
    }),
  )
  for (const part of chunks([...values.values()], UPSERT_CHUNK)) {
    const { error } = await supabase.from('hotel_attributes').upsert(part, { onConflict: 'hotel_id,attribute_id' })
    if (error) return { error: error.message, approved: 0 }
  }
  for (const [status, list] of [
    ['approved', approved],
    ['rejected', superseded],
  ] as const) {
    for (const part of chunks(list.map((s) => s.id), FILTER_CHUNK)) {
      const { error } = await supabase.from('attribute_suggestions').update({ status, reviewed_by: editorId, reviewed_at: now }).in('id', part)
      if (error) return { error: error.message, approved: 0 }
    }
  }
  const hotelIds = [...new Set(rows.map((r) => r.hotel_id))]
  for (const part of chunks(hotelIds, FILTER_CHUNK)) await supabase.from('hotels').update({ last_verified_at: now }).in('id', part)
  await rescoreHotels(hotelIds)
  return { error: null, approved: approved.length }
}
