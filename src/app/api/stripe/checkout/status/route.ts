import { NextResponse } from 'next/server'
import * as z from 'zod'
import { syncCheckoutSession } from '@/lib/billing/store'
import { getUser } from '@/lib/auth/session'
import { captureError } from '@/lib/sentry/capture-error'
import { createClient } from '@/lib/supabase/server'

// Called by the paywall after the embedded checkout completes: applies the
// subscription immediately instead of waiting for the webhook.

const querySchema = z.object({ session_id: z.string().regex(/^cs_(test|live)_[A-Za-z0-9]+$/) })

export async function GET(req: Request) {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams))
  if (!parsed.success) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  // The webhook is often faster: answer from the database without Stripe.
  const supabase = await createClient()
  const { data: premium } = await supabase.rpc('has_premium')
  if (premium === true) {
    const { data: sub } = await supabase
      .from('subscriptions')
      .select('current_period_end')
      .in('status', ['active', 'trialing'])
      .order('current_period_end', { ascending: false })
      .limit(1)
      .maybeSingle()
    return NextResponse.json({ state: 'complete', premium: true, periodEnd: sub?.current_period_end ?? null }, { headers: { 'Cache-Control': 'no-store' } })
  }
  try {
    const result = await syncCheckoutSession(parsed.data.session_id, user.id)
    if (result.state === 'forbidden') return NextResponse.json({ error: 'forbidden' }, { status: 403 })
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    await captureError(err, 'stripe-checkout-status', {}, { userId: user.id })
    return NextResponse.json({ error: 'status_failed' }, { status: 502 })
  }
}
