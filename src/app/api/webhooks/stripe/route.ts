import { NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { requireValue } from '@/lib/env'
import { serverEnv } from '@/lib/env.server'
import { webhookDeps } from '@/lib/billing/store'
import { processStripeEvent } from '@/lib/billing/webhook'
import { captureError } from '@/lib/sentry/capture-error'
import { stripe } from '@/lib/stripe/server'

// Stripe webhook (brief §11). The signature is checked against the raw body;
// processing, idempotency and failure policy live in lib/billing/webhook.ts.

export async function POST(req: Request) {
  const signature = req.headers.get('stripe-signature')
  if (!signature) return NextResponse.json({ error: 'missing signature' }, { status: 400 })
  const payload = await req.text()

  let event: Stripe.Event
  try {
    event = await stripe().webhooks.constructEventAsync(payload, signature, requireValue(serverEnv().STRIPE_WEBHOOK_SECRET, 'STRIPE_WEBHOOK_SECRET'))
  } catch {
    return NextResponse.json({ error: 'invalid signature' }, { status: 400 })
  }

  try {
    const result = await processStripeEvent(event, webhookDeps())
    return NextResponse.json({ received: true, ...result })
  } catch (err) {
    // Transient failure: Stripe retries with backoff.
    await captureError(err, 'stripe-webhook', { eventId: event.id, type: event.type })
    return NextResponse.json({ error: 'processing failed' }, { status: 500 })
  }
}
