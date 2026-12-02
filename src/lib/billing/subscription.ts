import type Stripe from 'stripe'

// Pure mapping from Stripe objects to our `subscriptions` row. The plan is
// decided by the price id only (never by metadata, which a client could set).

export interface SubscriptionRow {
  user_id: string
  stripe_customer_id: string
  stripe_subscription_id: string
  status: string
  price_id: string
  current_period_end: string
  cancel_at_period_end: boolean
}

export function customerId(customer: string | { id: string } | null): string | null {
  if (!customer) return null
  return typeof customer === 'string' ? customer : customer.id
}

/** The price every item of the subscription is on, if they agree. */
export function subscriptionPriceId(sub: Stripe.Subscription): string | null {
  const ids = [...new Set(sub.items.data.map((i) => i.price.id))]
  return ids.length === 1 ? ids[0] : null
}

/** Period end lives on the items since API 2025-03-31; take the latest. */
export function subscriptionPeriodEnd(sub: Stripe.Subscription): Date | null {
  const ends = sub.items.data.map((i) => i.current_period_end).filter((n): n is number => typeof n === 'number')
  if (!ends.length) return null
  return new Date(Math.max(...ends) * 1000)
}

/** Cancelling from the portal sets either flag depending on API version. */
export function isCancelScheduled(sub: Pick<Stripe.Subscription, 'cancel_at_period_end' | 'cancel_at' | 'status'>): boolean {
  return sub.status !== 'canceled' && (sub.cancel_at_period_end || sub.cancel_at !== null)
}

export type RowResult = { ok: true; row: SubscriptionRow } | { ok: false; reason: 'foreign_price' | 'no_period' | 'no_customer' }

export function toSubscriptionRow(sub: Stripe.Subscription, userId: string, premiumPriceId: string): RowResult {
  const price = subscriptionPriceId(sub)
  if (price !== premiumPriceId) return { ok: false, reason: 'foreign_price' }
  const end = subscriptionPeriodEnd(sub)
  if (!end) return { ok: false, reason: 'no_period' }
  const customer = customerId(sub.customer)
  if (!customer) return { ok: false, reason: 'no_customer' }
  return {
    ok: true,
    row: {
      user_id: userId,
      stripe_customer_id: customer,
      stripe_subscription_id: sub.id,
      status: sub.status,
      price_id: price,
      current_period_end: end.toISOString(),
      cancel_at_period_end: isCancelScheduled(sub),
    },
  }
}

/** Invoice → subscription id (moved under `parent` in API 2025-03-31). */
export function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const sub = invoice.parent?.subscription_details?.subscription
  if (!sub) return null
  return typeof sub === 'string' ? sub : sub.id
}
