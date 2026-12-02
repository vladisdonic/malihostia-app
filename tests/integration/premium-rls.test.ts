// End-to-end RLS check through the public API (PostgREST), exactly as a
// browser client could query it. Runs only against a local Supabase:
//   SUPABASE_TEST_URL=http://127.0.0.1:55321 SUPABASE_TEST_ANON_KEY=... npm run test:integration

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it } from 'vitest'
import { DEMO_PASSWORD } from '../../scripts/seed/demo'

const url = process.env.SUPABASE_TEST_URL
const anonKey = process.env.SUPABASE_TEST_ANON_KEY

function client(): SupabaseClient {
  return createClient(url!, anonKey!, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function signedIn(email: string): Promise<SupabaseClient> {
  const c = client()
  const { error } = await c.auth.signInWithPassword({ email, password: DEMO_PASSWORD })
  if (error) throw error
  return c
}

async function premiumValueCount(c: SupabaseClient): Promise<number> {
  const { data, error } = await c
    .from('hotel_attributes')
    .select('id, attributes!inner(is_premium)')
    .eq('attributes.is_premium', true)
  if (error) throw error
  return data.length
}

describe.skipIf(!url || !anonKey)('Premium enforcement through the API', () => {
  let anon: SupabaseClient
  let free: SupabaseClient
  let premium: SupabaseClient

  beforeAll(async () => {
    anon = client()
    free = await signedIn('rodina@demo.malihostia.test')
    premium = await signedIn('premium@demo.malihostia.test')
  })

  it('never returns premium values to anonymous visitors', async () => {
    expect(await premiumValueCount(anon)).toBe(0)
  })

  it('never returns premium values to free users', async () => {
    expect(await premiumValueCount(free)).toBe(0)
  })

  it('returns premium values to Premium users', async () => {
    expect(await premiumValueCount(premium)).toBeGreaterThan(0)
  })

  it('hides pricing rules from anonymous and free users', async () => {
    const anonResult = await anon.from('pricing_rules').select('id')
    expect(anonResult.data ?? []).toHaveLength(0)
    const freeResult = await free.from('pricing_rules').select('id')
    expect(freeResult.error).toBeNull()
    expect(freeResult.data).toHaveLength(0)
    const premiumResult = await premium.from('pricing_rules').select('id')
    expect(premiumResult.data?.length).toBeGreaterThan(0)
  })

  it('exposes only locked counts, not values, for free users', async () => {
    const { data: hotel } = await anon.from('hotels').select('id').eq('slug', 'hotel-zajaci-skok').single()
    const { data, error } = await anon.rpc('hotel_locked_counts', { p_hotel_id: hotel!.id })
    expect(error).toBeNull()
    expect(data?.length).toBeGreaterThan(0)
    for (const row of data ?? []) expect(Object.keys(row).sort()).toEqual(['category_key', 'locked_count'])
  })

  it('refuses has_premium() to anonymous callers without crashing the database', async () => {
    const { error } = await anon.rpc('has_premium')
    expect(error?.code).toBe('42501')
    // The database must still answer afterwards.
    const { error: after } = await anon.from('regions').select('id').limit(1)
    expect(after).toBeNull()
  })

  it('does not leak draft hotels', async () => {
    const { data } = await premium.from('hotels').select('slug').eq('slug', 'hotel-gastanovy-panacik')
    expect(data).toHaveLength(0)
  })
})
