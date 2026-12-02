import { NextResponse } from 'next/server'
import { isCronAuthorized } from '@/lib/auth/cron'
import { slovakDate } from '@/lib/format/sk'
import { captureError } from '@/lib/sentry/capture-error'
import { createAdminClient } from '@/lib/supabase/admin'

// Daily: anonymous hotel events → hotel_stats_daily (yesterday final, today
// partial). Idempotent, so reruns are safe. Also applies the retention
// promised in /ochrana-sukromia: raw events 90 days, claim notes 1 year.

const DAY = 86_400_000

export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const today = slovakDate(new Date())
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  const yesterday = d.toISOString().slice(0, 10)
  const db = createAdminClient()
  const result: Record<string, number> = {}
  for (const day of [yesterday, today]) {
    const { data, error } = await db.rpc('aggregate_hotel_stats', { p_day: day })
    if (error) {
      await captureError(new Error(error.message), 'cron-hotel-stats', { day })
      return NextResponse.json({ error: 'aggregation failed' }, { status: 500 })
    }
    result[day] = data ?? 0
  }
  const now = Date.now()
  const [events, notes] = await Promise.all([
    db.from('hotel_events').delete({ count: 'exact' }).lt('created_at', new Date(now - 90 * DAY).toISOString()),
    db.from('hotel_claims').update({ message: null }, { count: 'exact' }).not('message', 'is', null).lt('decided_at', new Date(now - 365 * DAY).toISOString()),
  ])
  if (events.error || notes.error) await captureError(new Error(events.error?.message ?? notes.error?.message), 'cron-hotel-stats-retention')
  return NextResponse.json({ aggregated: result, purgedEvents: events.count ?? 0, clearedClaimNotes: notes.count ?? 0 })
}
