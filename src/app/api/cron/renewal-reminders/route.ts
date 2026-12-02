import { NextResponse } from 'next/server'
import { isCronAuthorized } from '@/lib/auth/cron'
import { needsRenewalReminder, REMINDER_DAYS } from '@/lib/billing/reminders'
import { sendBillingEmail } from '@/lib/billing/store'
import { formatEur } from '@/lib/format/sk'
import { captureError } from '@/lib/sentry/capture-error'
import { premiumPriceId, stripe } from '@/lib/stripe/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Daily: e-mail everyone whose Premium renews within 7 days (once per period).

export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const now = new Date()
  const horizon = new Date(now.getTime() + REMINDER_DAYS * 86_400_000)
  const db = createAdminClient()
  const { data, error } = await db
    .from('subscriptions')
    .select('id, user_id, status, cancel_at_period_end, current_period_end, renewal_reminder_sent_for')
    .in('status', ['active', 'trialing'])
    .eq('cancel_at_period_end', false)
    .gt('current_period_end', now.toISOString())
    .lte('current_period_end', horizon.toISOString())
  if (error) {
    await captureError(new Error(error.message), 'cron-renewal-reminders')
    return NextResponse.json({ error: 'query failed' }, { status: 500 })
  }

  const due = (data ?? []).filter((s) => needsRenewalReminder(s, now))
  if (!due.length) return NextResponse.json({ sent: 0, due: 0 })

  const price = await stripe().prices.retrieve(premiumPriceId())
  const amount = formatEur((price.unit_amount ?? 1490) / 100)
  let sent = 0
  for (const s of due) {
    const delivered = await sendBillingEmail('renewal_reminder', s.user_id, s.current_period_end, amount)
    if (!delivered) continue
    const { error: markError } = await db.from('subscriptions').update({ renewal_reminder_sent_for: s.current_period_end }).eq('id', s.id)
    if (markError) await captureError(new Error(markError.message), 'cron-renewal-reminders-mark', {}, { userId: s.user_id })
    else sent++
  }
  return NextResponse.json({ sent, due: due.length })
}
