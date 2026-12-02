import 'server-only'
import type Stripe from 'stripe'
import { publicEnv } from '@/lib/env'
import { billingEmailContent, type BillingEmailKind } from '@/lib/email/billing'
import { trackServer } from '@/lib/analytics/track-server'
import { sendEmail } from '@/lib/email/send'
import { BillingEmail } from '@/lib/email/templates/BillingEmail'
import { captureError } from '@/lib/sentry/capture-error'
import { premiumPriceId, stripe } from '@/lib/stripe/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { customerId, toSubscriptionRow, type SubscriptionRow } from './subscription'
import type { WebhookDeps } from './webhook'

// Service-role side of billing: customer mapping, subscription upserts,
// webhook bookkeeping and billing e-mails.

const ACTIVE = new Set(['active', 'trialing'])

function db() {
  return createAdminClient()
}

async function customerForUser(userId: string): Promise<string | null> {
  const { data, error } = await db().from('billing_customers').select('stripe_customer_id').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(`billing_customers: ${error.message}`)
  return data?.stripe_customer_id ?? null
}

async function linkCustomer(userId: string, stripeCustomerId: string): Promise<void> {
  const { error } = await db()
    .from('billing_customers')
    .upsert({ user_id: userId, stripe_customer_id: stripeCustomerId }, { onConflict: 'user_id', ignoreDuplicates: true })
  if (error) throw new Error(`billing_customers link: ${error.message}`)
}

async function upsertSubscription(row: SubscriptionRow): Promise<void> {
  const { error } = await db().from('subscriptions').upsert(row, { onConflict: 'stripe_subscription_id' })
  if (error) throw new Error(`subscriptions upsert: ${error.message}`)
}

/** Reuses the user's Stripe customer or creates one (brief §11). */
export async function getOrCreateCustomer(userId: string, email: string | null): Promise<string> {
  const existing = await customerForUser(userId)
  if (existing) return existing
  const customer = await stripe().customers.create(
    { email: email ?? undefined, metadata: { user_id: userId } },
    { idempotencyKey: `customer-${userId}` },
  )
  await linkCustomer(userId, customer.id)
  // A concurrent request may have linked another customer first; use that one.
  return (await customerForUser(userId)) ?? customer.id
}

export async function recordConsent(input: {
  userId: string
  stripeCustomerId: string
  checkoutSessionId: string
  termsVersion: string
  consentTextVersion: string
}): Promise<void> {
  const { error } = await db().from('premium_consents').insert({
    user_id: input.userId,
    stripe_customer_id: input.stripeCustomerId,
    checkout_session_id: input.checkoutSessionId,
    terms_version: input.termsVersion,
    consent_text_version: input.consentTextVersion,
  })
  if (error) throw new Error(`premium_consents: ${error.message}`)
}

export type CheckoutSync =
  | { state: 'complete'; premium: boolean; periodEnd: string | null }
  | { state: 'open' | 'expired' | 'forbidden' }

/**
 * Applies a finished Checkout Session right away, so Premium does not wait
 * for the webhook (which does the same upsert, idempotently).
 */
export async function syncCheckoutSession(sessionId: string, userId: string): Promise<CheckoutSync> {
  const session = await stripe().checkout.sessions.retrieve(sessionId, { expand: ['subscription'] })
  if (session.client_reference_id !== userId) return { state: 'forbidden' }
  if (session.status !== 'complete' || !session.subscription) return { state: session.status === 'expired' ? 'expired' : 'open' }
  const sub: Stripe.Subscription =
    typeof session.subscription === 'string' ? await stripe().subscriptions.retrieve(session.subscription) : session.subscription
  const customer = customerId(session.customer)
  if (customer) await linkCustomer(userId, customer)
  const result = toSubscriptionRow(sub, userId, premiumPriceId())
  if (!result.ok) return { state: 'complete', premium: false, periodEnd: null }
  await upsertSubscription(result.row)
  return { state: 'complete', premium: ACTIVE.has(result.row.status), periodEnd: result.row.current_period_end }
}

export async function customerIdForUser(userId: string): Promise<string | null> {
  return customerForUser(userId)
}

/** Cancels every live subscription of the user (account deletion). */
export async function cancelSubscriptionsForUser(userId: string): Promise<void> {
  const { data, error } = await db().from('subscriptions').select('stripe_subscription_id, status').eq('user_id', userId)
  if (error) throw new Error(`subscriptions: ${error.message}`)
  for (const s of data ?? []) {
    if (s.status === 'canceled' || s.status === 'incomplete_expired') continue
    await stripe().subscriptions.cancel(s.stripe_subscription_id, { prorate: false })
  }
}

/** Sends a billing e-mail; failures are reported, never thrown (no webhook retry storm). */
export async function sendBillingEmail(kind: BillingEmailKind, userId: string, periodEnd: string, amount?: string): Promise<boolean> {
  try {
    const { data, error } = await db().auth.admin.getUserById(userId)
    if (error || !data.user?.email) throw new Error(`no e-mail for user: ${error?.message ?? 'missing'}`)
    const { subject, ...props } = billingEmailContent(kind, { siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL, periodEnd, amount })
    const result = await sendEmail({ to: data.user.email, subject, react: BillingEmail(props) })
    return result.delivered
  } catch (err) {
    await captureError(err, 'billing-email', { kind }, { userId })
    return false
  }
}

export function webhookDeps(): WebhookDeps {
  const client = db()
  return {
    premiumPriceId: premiumPriceId(),
    async claimEvent(eventId, type) {
      const { error } = await client.from('stripe_webhook_events').insert({ event_id: eventId, type })
      if (!error) return 'claimed'
      if (error.code !== '23505') throw new Error(`stripe_webhook_events claim: ${error.message}`)
      const { data, error: readError } = await client.from('stripe_webhook_events').select('succeeded').eq('event_id', eventId).single()
      if (readError) throw new Error(`stripe_webhook_events read: ${readError.message}`)
      // An earlier attempt that failed is processed again (Stripe retry).
      return data.succeeded ? 'done' : 'claimed'
    },
    async finishEvent(eventId, outcome) {
      const { error } = await client
        .from('stripe_webhook_events')
        .update({ processed_at: new Date().toISOString(), succeeded: outcome.succeeded, error: outcome.error ?? null })
        .eq('event_id', eventId)
      if (error) throw new Error(`stripe_webhook_events finish: ${error.message}`)
    },
    retrieveSubscription: (id) => stripe().subscriptions.retrieve(id),
    async userIdForCustomer(stripeCustomerId) {
      const { data, error } = await client.from('billing_customers').select('user_id').eq('stripe_customer_id', stripeCustomerId).maybeSingle()
      if (error) throw new Error(`billing_customers: ${error.message}`)
      return data?.user_id ?? null
    },
    linkCustomer,
    upsertSubscription,
    async sendEmail(kind, userId, row) {
      if (kind === 'premium_confirmed') await trackServer('premium_activated', null, '/premium')
      await sendBillingEmail(kind, userId, row.current_period_end)
    },
    async reportPermanent(error, extra, userId) {
      await captureError(error, 'stripe-webhook-permanent', extra, userId ? { userId } : undefined)
    },
  }
}
