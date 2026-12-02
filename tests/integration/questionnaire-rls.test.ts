// Hotel questionnaires (import phase 2) through the public API: tokens are
// hashed and server-only, answers are editor-only suggestions.
//   SUPABASE_TEST_URL=http://127.0.0.1:55321 SUPABASE_TEST_ANON_KEY=... npm run test:integration

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it } from 'vitest'
import { DEMO_PASSWORD } from '../../scripts/seed/demo'

const url = process.env.SUPABASE_TEST_URL
const anonKey = process.env.SUPABASE_TEST_ANON_KEY

function client(): SupabaseClient {
  return createClient(url!, anonKey!, { auth: { persistSession: false, autoRefreshToken: false } })
}

describe.skipIf(!url || !anonKey)('Hotel questionnaires through the API', () => {
  let anon: SupabaseClient
  let parent: SupabaseClient

  beforeAll(async () => {
    anon = client()
    parent = client()
    const { error } = await parent.auth.signInWithPassword({ email: 'rodina@demo.malihostia.test', password: DEMO_PASSWORD })
    if (error) throw error
  })

  it('hides questionnaires and their token hashes', async () => {
    const { error } = await anon.from('hotel_questionnaires').select('token_hash').limit(1)
    expect(error?.code).toBe('42501')
    const { data } = await parent.from('hotel_questionnaires').select('token_hash')
    expect(data).toEqual([])
  })

  it('does not let clients submit answers', async () => {
    for (const c of [anon, parent]) {
      const { error } = await c.rpc('submit_hotel_questionnaire', { p_token_hash: 'x', p_answers: [], p_name: 'A', p_role: 'B' })
      expect(error).not.toBeNull()
    }
  })

  it('keeps suggestions away from parents', async () => {
    const { data } = await parent.from('attribute_suggestions').select('id').eq('origin', 'questionnaire')
    expect(data ?? []).toEqual([])
  })
})
