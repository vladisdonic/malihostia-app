import { NextResponse } from 'next/server'
import { isCronAuthorized } from '@/lib/auth/cron'
import { serverEnv } from '@/lib/env.server'
import { configChecks } from '@/lib/launch/checks'
import { createAdminClient } from '@/lib/supabase/admin'

// Launch readiness of this deployment (npm run launch:check). CRON_SECRET
// protected; answers with pass/fail only, never with configuration values.

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const checks = configChecks(serverEnv())
  // The newest migrations are applied when their tables/columns answer.
  const db = createAdminClient()
  const [claims, published, demo] = await Promise.all([
    db.from('hotel_claims').select('message').limit(1),
    db.from('hotels').select('id', { count: 'exact', head: true }).eq('status', 'published').eq('is_demo', false),
    db.from('hotels').select('id', { count: 'exact', head: true }).eq('status', 'published').eq('is_demo', true),
  ])
  checks.push({ id: 'migrations', ok: !claims.error, hint: 'Apply all supabase/migrations to the production database (last: hotelier)' })
  checks.push({ id: 'real-hotels', ok: (published.count ?? 0) > 0, hint: 'Publish at least one real (non-demo) hotel' })
  checks.push({ id: 'no-demo-hotels', ok: (demo.count ?? 0) === 0, hint: 'Demo hotels must not be published in production' })
  return NextResponse.json({ ok: checks.every((c) => c.ok), checks })
}
