import 'server-only'
import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { publicEnv, requireValue } from '@/lib/env'
import { serverEnv } from '@/lib/env.server'

// Service-role client: bypasses RLS. Only for server actions, route handlers
// and cron jobs — never import from a Client Component.
export function createAdminClient() {
  return createClient<Database>(
    requireValue(publicEnv.NEXT_PUBLIC_SUPABASE_URL, 'NEXT_PUBLIC_SUPABASE_URL'),
    requireValue(serverEnv().SUPABASE_SERVICE_ROLE_KEY, 'SUPABASE_SERVICE_ROLE_KEY'),
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
}
