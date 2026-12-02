import 'server-only'
import { revalidatePath } from 'next/cache'
import { attributeFromRow } from '@/lib/domain/attributes'
import { METHODOLOGY_VERSION } from '@/lib/domain/methodology'
import { computeHotelScores, toScoreRows, type HotelValues } from '@/lib/domain/scoring'
import type { AttributeDefinition, AttributeValue } from '@/lib/domain/types'
import { createAdminClient } from '@/lib/supabase/admin'

// Server-side rescoring after admin edits (brief §6: scores are computed by
// the engine, never written by hand). Uses the service role because
// hotel_scores is closed to clients; callers check the editor first.

const ATTRIBUTE_COLUMNS =
  'id, key, category_key, label, help_text, value_type, unit, enum_options, normalizer, weights, dealbreaker, applies_when, is_premium, is_filterable, is_free_filter, review_question, sort'

export async function loadAttributesFresh(): Promise<(AttributeDefinition & { id: string })[]> {
  const { data, error } = await createAdminClient().from('attributes').select(ATTRIBUTE_COLUMNS).order('sort')
  if (error) throw new Error(`attributes: ${error.message}`)
  return data.map((row) => ({ ...attributeFromRow(row), id: row.id }))
}

/** METHODOLOGY_VERSION, suffixed with the number of weight edits made in the admin. */
export async function effectiveMethodologyVersion(): Promise<string> {
  const { count, error } = await createAdminClient().from('methodology_changes').select('id', { count: 'exact', head: true })
  if (error) throw new Error(`methodology_changes: ${error.message}`)
  return count ? `${METHODOLOGY_VERSION}+r${count}` : METHODOLOGY_VERSION
}

export async function hotelValues(hotelId: string): Promise<HotelValues> {
  const { data, error } = await createAdminClient().from('hotel_attributes').select('value, attributes!inner(key)').eq('hotel_id', hotelId)
  if (error) throw new Error(`hotel_attributes: ${error.message}`)
  return Object.fromEntries(
    (data as unknown as { value: AttributeValue | null; attributes: { key: string } }[]).map((r) => [r.attributes.key, r.value]),
  )
}

export async function rescoreHotels(
  hotelIds: readonly string[],
  context?: { attributes?: AttributeDefinition[]; version?: string },
): Promise<void> {
  if (!hotelIds.length) return
  const db = createAdminClient()
  const attributes = context?.attributes ?? (await loadAttributesFresh())
  const methodologyVersion = context?.version ?? (await effectiveMethodologyVersion())
  for (const id of hotelIds) {
    const scores = computeHotelScores(attributes, await hotelValues(id), { methodologyVersion })
    const rows = toScoreRows(id, scores).map((r) => ({ ...r, computed_at: new Date().toISOString() }))
    const { error: delError } = await db.from('hotel_scores').delete().eq('hotel_id', id)
    if (delError) throw new Error(`hotel_scores delete: ${delError.message}`)
    const { error } = await db.from('hotel_scores').insert(rows)
    if (error) throw new Error(`hotel_scores insert: ${error.message}`)
  }
}

export async function rescoreAllHotels(): Promise<number> {
  const { data, error } = await createAdminClient().from('hotels').select('id')
  if (error) throw new Error(`hotels: ${error.message}`)
  await rescoreHotels(data.map((h) => h.id))
  return data.length
}

/**
 * On-demand ISR revalidation after catalogue edits. A hotel appears on its
 * detail page, region pages, collections and the home page, so the whole
 * public tree is revalidated; pages regenerate lazily on the next visit.
 */
export function revalidateCatalog(): void {
  revalidatePath('/', 'layout')
  revalidatePath('/sitemap.xml')
  revalidatePath('/sitemaps/[segment]', 'page')
  revalidatePath('/llms.txt')
}
