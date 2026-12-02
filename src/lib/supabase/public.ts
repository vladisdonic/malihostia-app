import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { publicEnv } from '@/lib/env'
import type { Database } from './database.types'

// Cookie-less anon client for public, cacheable pages (ISR). It never carries
// a session, so RLS guarantees it only ever sees free, published data.
let cached: SupabaseClient<Database> | null | undefined

export function createPublicClient(): SupabaseClient<Database> | null {
  if (cached !== undefined) return cached
  const url = publicEnv.NEXT_PUBLIC_SUPABASE_URL
  const key = publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY
  cached = url && key ? createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null
  return cached
}
