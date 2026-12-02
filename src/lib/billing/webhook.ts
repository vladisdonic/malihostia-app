import type Stripe from 'stripe'
import { customerId, invoiceSubscriptionId, isCancelScheduled, toSubscriptionRow, type SubscriptionRow } from './subscription'

// Stripe webhook processing (brief §11), independent of HTTP and storage so it
// can be unit-tested with fake events:
//   1. the route verifies the signature and calls processStripeEvent;
//   2. claim the event id (idempotency, a finished event is acknowledged);
//   3. apply the effect (subscription upsert, e-mail);
//   4. mark the event succeeded, or record a permanent failure.
// Transient errors (network, database) are rethrown so Stripe retries;
// permanent ones (unknown customer, foreign price) are acknowledged.

export type BillingEmail = 'premium_confirmed' | 'payment_failed' | 'cancellation_scheduled'

export interface WebhookDeps {
  premiumPriceId: string
  /** Inserts the claim row; 'done' when the event already succeeded. */
  claimEvent(eventId: string, type: string): Promise<'claimed' | 'done'>
  finishEvent(eventId: string, outcome: { succeeded: boolean; error?: string }): Promise<void>
  retrieveSubscription(id: string): Promise<Stripe.Subscription>
  userIdForCustomer(customerId: string): Promise<string | null>
  linkCustomer(userId: string, customerId: string): Promise<void>
  upsertSubscription(row: SubscriptionRow): Promise<void>
  sendEmail(kind: BillingEmail, userId: string, row: SubscriptionRow): Promise<void>
  reportPermanent(error: Error, extra: Record<string, unknown>, userId?: string): Promise<void>
}

export class PermanentWebhookError extends Error {
  constructor(
    message: string,
    readonly userId?: string,
  ) {
    super(message)
    this.name = 'PermanentWebhookError'
  }
}

export const HANDLED_EVENTS = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
] as const

export type WebhookResult = { status: 'processed' | 'duplicate' | 'ignored' } | { status: 'failed'; error: string }

async function resolveUser(deps: WebhookDeps, sub: Stripe.Subscription): Promise<string> {
  const customer = customerId(sub.customer)
  const mapped = customer ? await deps.userIdForCustomer(customer) : null
  if (mapped) return mapped
  // Only used to find the user, never to decide the plan.
  const fromMetadata = sub.metadata?.user_id
  if (fromMetadata && customer) {
    await deps.linkCustomer(fromMetadata, customer)
    return fromMetadata
  }
  throw new PermanentWebhookError(`no user for customer ${customer ?? 'none'}`)
}

async function sync(deps: WebhookDeps, sub: Stripe.Subscription, userId?: string): Promise<SubscriptionRow> {
  const user = userId ?? (await resolveUser(deps, sub))
  const result = toSubscriptionRow(sub, user, deps.premiumPriceId)
  if (!result.ok) throw new PermanentWebhookError(`subscription ${sub.id}: ${result.reason}`, user)
  await deps.upsertSubscription(result.row)
  return result.row
}

async function apply(event: Stripe.Event, deps: WebhookDeps): Promise<'processed' | 'ignored'> {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object
      if (session.mode !== 'subscription' || !session.subscription) return 'ignored'
      const userId = session.client_reference_id
      const customer = customerId(session.customer)
      if (!userId || !customer) throw new PermanentWebhookError(`session ${session.id} without user or customer`)
      await deps.linkCustomer(userId, customer)
      const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription.id
      const row = await sync(deps, await deps.retrieveSubscription(subId), userId)
      if (row.status === 'active' || row.status === 'trialing') await deps.sendEmail('premium_confirmed', userId, row)
      return 'processed'
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      // Re-read the current state: events can arrive out of order.
      const sub = event.type === 'customer.subscription.deleted' ? event.data.object : await deps.retrieveSubscription(event.data.object.id)
      const row = await sync(deps, sub)
      const previous = (event.data as { previous_attributes?: Partial<Stripe.Subscription> }).previous_attributes
      const becameScheduled =
        event.type === 'customer.subscription.updated' &&
        isCancelScheduled(sub) &&
        previous !== undefined &&
        ('cancel_at_period_end' in previous || 'cancel_at' in previous) &&
        !isCancelScheduled({ ...sub, ...previous } as Stripe.Subscription)
      if (becameScheduled) await deps.sendEmail('cancellation_scheduled', row.user_id, row)
      return 'processed'
    }
    case 'invoice.paid':
    case 'invoice.payment_failed': {
      const subId = invoiceSubscriptionId(event.data.object)
      if (!subId) return 'ignored'
      const row = await sync(deps, await deps.retrieveSubscription(subId))
      if (event.type === 'invoice.payment_failed') await deps.sendEmail('payment_failed', row.user_id, row)
      return 'processed'
    }
    default:
      return 'ignored'
  }
}

export async function processStripeEvent(event: Stripe.Event, deps: WebhookDeps): Promise<WebhookResult> {
  if ((await deps.claimEvent(event.id, event.type)) === 'done') return { status: 'duplicate' }
  try {
    const status = await apply(event, deps)
    await deps.finishEvent(event.id, { succeeded: true })
    return { status }
  } catch (err) {
    if (!(err instanceof PermanentWebhookError)) throw err
    await deps.finishEvent(event.id, { succeeded: false, error: err.message })
    await deps.reportPermanent(err, { eventId: event.id, type: event.type }, err.userId)
    return { status: 'failed', error: err.message }
  }
}
