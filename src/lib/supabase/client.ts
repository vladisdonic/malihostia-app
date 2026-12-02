'use client'

import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './database.types'
import { publicEnv, requireValue } from '@/lib/env'

// Browser client: anon key only, every read is subject to RLS.
export function createClient() {
  return createBrowserClient<Database>(
    requireValue(publicEnv.NEXT_PUBLIC_SUPABASE_URL, 'NEXT_PUBLIC_SUPABASE_URL'),
    requireValue(publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'NEXT_PUBLIC_SUPABASE_ANON_KEY'),
  )
}
