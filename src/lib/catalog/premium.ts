import 'server-only'
import type { AttributeValue } from '@/lib/domain/types'
import type { PricingRule } from '@/lib/domain/pricing'
import { createClient } from '@/lib/supabase/server'
import { buildCategories, getAttributes, HOTEL_VALUE_SELECT, type CategoryView, type HotelValueRow } from './queries'
import { PRICING_RULE_SELECT, pricingRuleFromRow, type PricingRuleRow } from './pricing-rules'

// Premium read model. Always the signed-in user's client: RLS returns Premium
// values and pricing rules only when has_premium() is true, so these helpers
// can never leak them, whatever the caller does. Only dynamic routes use them.

export async function viewerHasPremium(): Promise<boolean> {
  const supabase = await createClient()
  const { data } = await supabase.rpc('has_premium')
  return data === true
}

async function hotelId(slug: string): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('hotels').select('id').eq('slug', slug).eq('status', 'published').maybeSingle()
  if (error) throw new Error(`hotels: ${error.message}`)
  return data?.id ?? null
}

/** Every visible parameter of a hotel, grouped by category (nothing locked). */
export async function getPremiumCategories(slug: string): Promise<CategoryView[] | null> {
  const id = await hotelId(slug)
  if (!id) return null
  const supabase = await createClient()
  const [attributes, values] = await Promise.all([
    getAttributes(),
    supabase.from('hotel_attributes').select(HOTEL_VALUE_SELECT).eq('hotel_id', id),
  ])
  if (values.error) throw new Error(`hotel_attributes: ${values.error.message}`)
  return buildCategories(attributes, values.data as unknown as HotelValueRow[], new Map())
}

export async function getPricingRules(slug: string): Promise<{ hotelId: string; rules: PricingRule[] } | null> {
  const id = await hotelId(slug)
  if (!id) return null
  const supabase = await createClient()
  const { data, error } = await supabase.from('pricing_rules').select(PRICING_RULE_SELECT).eq('hotel_id', id)
  if (error) throw new Error(`pricing_rules: ${error.message}`)
  return { hotelId: id, rules: (data as unknown as PricingRuleRow[]).map(pricingRuleFromRow) }
}

/** Values of the given attributes for all hotels (hotel id → key → value). */
export async function getAttributeValues(keys: readonly string[], hotelIds?: readonly string[]): Promise<Map<string, Record<string, AttributeValue>>> {
  const out = new Map<string, Record<string, AttributeValue>>()
  if (!keys.length) return out
  const supabase = await createClient()
  let query = supabase
    .from('hotel_attributes')
    .select('hotel_id, value, attributes!inner(key)')
    .in('attributes.key', [...keys])
    .not('value', 'is', null)
  if (hotelIds) query = query.in('hotel_id', [...hotelIds])
  const { data, error } = await query
  if (error) throw new Error(`hotel_attributes: ${error.message}`)
  for (const row of data as unknown as { hotel_id: string; value: AttributeValue; attributes: { key: string } }[]) {
    const entry = out.get(row.hotel_id) ?? {}
    entry[row.attributes.key] = row.value
    out.set(row.hotel_id, entry)
  }
  return out
}

/** All visible values (with detail) of the given hotels, for the comparison. */
export async function getHotelValues(hotelIds: readonly string[]): Promise<Map<string, Record<string, { value: AttributeValue | null; detail: string | null }>>> {
  const out = new Map<string, Record<string, { value: AttributeValue | null; detail: string | null }>>()
  if (!hotelIds.length) return out
  const supabase = await createClient()
  const { data, error } = await supabase.from('hotel_attributes').select('hotel_id, value, detail, attributes!inner(key)').in('hotel_id', [...hotelIds])
  if (error) throw new Error(`hotel_attributes: ${error.message}`)
  for (const row of data as unknown as { hotel_id: string; value: AttributeValue | null; detail: string | null; attributes: { key: string } }[]) {
    const entry = out.get(row.hotel_id) ?? {}
    entry[row.attributes.key] = { value: row.value, detail: row.detail }
    out.set(row.hotel_id, entry)
  }
  return out
}
