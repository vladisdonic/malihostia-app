import type Stripe from 'stripe'
import { describe, expect, it, vi } from 'vitest'
import { invoiceSubscriptionId, isCancelScheduled, subscriptionPeriodEnd, toSubscriptionRow, type SubscriptionRow } from './subscription'
import { processStripeEvent, type WebhookDeps } from './webhook'

const PRICE = 'price_premium'
const PERIOD_END = 1_822_000_000 // 2027-09-26

function subscription(over: Partial<Stripe.Subscription> & { price?: string; periodEnd?: number } = {}): Stripe.Subscription {
  const { price = PRICE, periodEnd = PERIOD_END, ...rest } = over
  return {
    id: 'sub_1',
    object: 'subscription',
    customer: 'cus_1',
    status: 'active',
    cancel_at_period_end: false,
    cancel_at: null,
    metadata: {},
    items: { object: 'list', data: [{ price: { id: price }, current_period_end: periodEnd }] },
    ...rest,
  } as unknown as Stripe.Subscription
}

function event(type: string, object: unknown, extra: Record<string, unknown> = {}): Stripe.Event {
  return { id: `evt_${type}`, type, data: { object, ...extra } } as unknown as Stripe.Event
}

function deps(over: Partial<WebhookDeps> = {}) {
  const rows: SubscriptionRow[] = []
  const emails: string[] = []
  const finished: { id: string; succeeded: boolean; error?: string }[] = []
  const links: [string, string][] = []
  const d: WebhookDeps = {
    premiumPriceId: PRICE,
    claimEvent: vi.fn(async () => 'claimed' as const),
    finishEvent: vi.fn(async (id, o) => void finished.push({ id, ...o })),
    retrieveSubscription: vi.fn(async () => subscription()),
    userIdForCustomer: vi.fn(async () => 'user-1'),
    linkCustomer: vi.fn(async (u, c) => void links.push([u, c])),
    upsertSubscription: vi.fn(async (r) => void rows.push(r)),
    sendEmail: vi.fn(async (kind) => void emails.push(kind)),
    reportPermanent: vi.fn(async () => {}),
    ...over,
  }
  return { d, rows, emails, finished, links }
}

describe('subscription mapping', () => {
  it('maps an active Premium subscription', () => {
    const r = toSubscriptionRow(subscription(), 'user-1', PRICE)
    expect(r).toEqual({
      ok: true,
      row: {
        user_id: 'user-1',
        stripe_customer_id: 'cus_1',
        stripe_subscription_id: 'sub_1',
        status: 'active',
        price_id: PRICE,
        current_period_end: new Date(PERIOD_END * 1000).toISOString(),
        cancel_at_period_end: false,
      },
    })
  })

  it('refuses a subscription on another price (plan comes from the price id)', () => {
    expect(toSubscriptionRow(subscription({ price: 'price_other', metadata: { plan: 'premium' } }), 'u', PRICE)).toEqual({
      ok: false,
      reason: 'foreign_price',
    })
  })

  it('refuses mixed prices, missing period and missing customer', () => {
    const mixed = subscription()
    mixed.items.data.push({ price: { id: 'price_other' }, current_period_end: PERIOD_END } as unknown as Stripe.SubscriptionItem)
    expect(toSubscriptionRow(mixed, 'u', PRICE)).toMatchObject({ ok: false, reason: 'foreign_price' })
    const noPeriod = subscription()
    ;(noPeriod.items.data[0] as unknown as { current_period_end: unknown }).current_period_end = undefined
    expect(toSubscriptionRow(noPeriod, 'u', PRICE)).toMatchObject({ ok: false, reason: 'no_period' })
    expect(toSubscriptionRow(subscription({ customer: null as unknown as string }), 'u', PRICE)).toMatchObject({ ok: false, reason: 'no_customer' })
  })

  it('reads the customer from an expanded object and the latest item period', () => {
    const s = subscription({ customer: { id: 'cus_obj' } as unknown as Stripe.Customer })
    s.items.data.push({ price: { id: PRICE }, current_period_end: PERIOD_END + 100 } as unknown as Stripe.SubscriptionItem)
    const r = toSubscriptionRow(s, 'u', PRICE)
    expect(r.ok && r.row.stripe_customer_id).toBe('cus_obj')
    expect(subscriptionPeriodEnd(s)?.getTime()).toBe((PERIOD_END + 100) * 1000)
  })

  it('treats cancel_at and cancel_at_period_end as a scheduled cancellation', () => {
    expect(isCancelScheduled({ cancel_at_period_end: true, cancel_at: null, status: 'active' })).toBe(true)
    expect(isCancelScheduled({ cancel_at_period_end: false, cancel_at: PERIOD_END, status: 'active' })).toBe(true)
    expect(isCancelScheduled({ cancel_at_period_end: true, cancel_at: null, status: 'canceled' })).toBe(false)
    expect(isCancelScheduled({ cancel_at_period_end: false, cancel_at: null, status: 'active' })).toBe(false)
  })

  it('finds the subscription of an invoice', () => {
    const inv = (sub: unknown) => ({ parent: sub === undefined ? null : { subscription_details: { subscription: sub } } }) as unknown as Stripe.Invoice
    expect(invoiceSubscriptionId(inv('sub_1'))).toBe('sub_1')
    expect(invoiceSubscriptionId(inv({ id: 'sub_2' }))).toBe('sub_2')
    expect(invoiceSubscriptionId(inv(undefined))).toBeNull()
  })
})

describe('processStripeEvent', () => {
  const completed = (over: Record<string, unknown> = {}) =>
    event('checkout.session.completed', { id: 'cs_1', mode: 'subscription', subscription: 'sub_1', client_reference_id: 'user-1', customer: 'cus_1', ...over })

  it('activates Premium after checkout and sends the confirmation once', async () => {
    const { d, rows, emails, finished, links } = deps()
    await expect(processStripeEvent(completed(), d)).resolves.toEqual({ status: 'processed' })
    expect(links).toEqual([['user-1', 'cus_1']])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ user_id: 'user-1', status: 'active' })
    expect(emails).toEqual(['premium_confirmed'])
    expect(finished).toEqual([{ id: 'evt_checkout.session.completed', succeeded: true }])
  })

  it('acknowledges an event that already succeeded without side effects (idempotency)', async () => {
    const { d, rows, emails } = deps({ claimEvent: vi.fn(async () => 'done' as const) })
    await expect(processStripeEvent(completed(), d)).resolves.toEqual({ status: 'duplicate' })
    expect(rows).toHaveLength(0)
    expect(emails).toHaveLength(0)
  })

  it('does not confirm an incomplete subscription', async () => {
    const { d, emails } = deps({ retrieveSubscription: vi.fn(async () => subscription({ status: 'incomplete' })) })
    await processStripeEvent(completed(), d)
    expect(emails).toEqual([])
  })

  it('ignores payment-mode sessions and unrelated events', async () => {
    const { d, rows, finished } = deps()
    await expect(processStripeEvent(completed({ mode: 'payment', subscription: null }), d)).resolves.toEqual({ status: 'ignored' })
    await expect(processStripeEvent(event('customer.created', {}), d)).resolves.toEqual({ status: 'ignored' })
    expect(rows).toHaveLength(0)
    expect(finished.every((f) => f.succeeded)).toBe(true)
  })

  it('records a permanent failure and answers 200 (no retry storm) for a foreign price', async () => {
    const { d, rows, finished } = deps({ retrieveSubscription: vi.fn(async () => subscription({ price: 'price_other' })) })
    const result = await processStripeEvent(completed(), d)
    expect(result).toEqual({ status: 'failed', error: 'subscription sub_1: foreign_price' })
    expect(rows).toHaveLength(0)
    expect(finished).toEqual([{ id: 'evt_checkout.session.completed', succeeded: false, error: 'subscription sub_1: foreign_price' }])
    expect(d.reportPermanent).toHaveBeenCalledOnce()
  })

  it('treats a session without user as permanent', async () => {
    const { d } = deps()
    await expect(processStripeEvent(completed({ client_reference_id: null }), d)).resolves.toMatchObject({ status: 'failed' })
  })

  it('rethrows transient errors so Stripe retries', async () => {
    const { d, finished } = deps({ upsertSubscription: vi.fn(async () => Promise.reject(new Error('db down'))) })
    await expect(processStripeEvent(completed(), d)).rejects.toThrow('db down')
    expect(finished).toHaveLength(0)
  })

  it('re-reads the subscription on updates (out-of-order events)', async () => {
    const latest = subscription({ status: 'past_due' })
    const { d, rows } = deps({ retrieveSubscription: vi.fn(async () => latest) })
    await processStripeEvent(event('customer.subscription.updated', subscription({ status: 'active' })), d)
    expect(rows[0].status).toBe('past_due')
  })

  it('sends the cancellation e-mail only when the cancellation becomes scheduled', async () => {
    const scheduled = subscription({ cancel_at_period_end: true })
    const { d, emails, rows } = deps({ retrieveSubscription: vi.fn(async () => scheduled) })
    await processStripeEvent(event('customer.subscription.updated', scheduled, { previous_attributes: { cancel_at_period_end: false } }), d)
    expect(emails).toEqual(['cancellation_scheduled'])
    expect(rows[0].cancel_at_period_end).toBe(true)

    const other = deps({ retrieveSubscription: vi.fn(async () => scheduled) })
    await processStripeEvent(event('customer.subscription.updated', scheduled, { previous_attributes: { metadata: {} } }), other.d)
    await processStripeEvent(event('customer.subscription.updated', scheduled), other.d)
    expect(other.emails).toEqual([])
  })

  it('stores the final state of a deleted subscription without re-reading it', async () => {
    const { d, rows } = deps()
    await processStripeEvent(event('customer.subscription.deleted', subscription({ status: 'canceled' })), d)
    expect(d.retrieveSubscription).not.toHaveBeenCalled()
    expect(rows[0].status).toBe('canceled')
  })

  it('links the user from subscription metadata when the customer is unknown', async () => {
    const { d, rows, links } = deps({
      userIdForCustomer: vi.fn(async () => null),
      retrieveSubscription: vi.fn(async () => subscription({ metadata: { user_id: 'user-9' } })),
    })
    await processStripeEvent(event('customer.subscription.created', subscription()), d)
    expect(links).toEqual([['user-9', 'cus_1']])
    expect(rows[0].user_id).toBe('user-9')
  })

  it('fails permanently when no user can be found', async () => {
    const { d } = deps({ userIdForCustomer: vi.fn(async () => null) })
    await expect(processStripeEvent(event('customer.subscription.created', subscription()), d)).resolves.toEqual({
      status: 'failed',
      error: 'no user for customer cus_1',
    })
  })

  it('renews on invoice.paid and warns on invoice.payment_failed', async () => {
    const invoice = { parent: { subscription_details: { subscription: 'sub_1' } } }
    const paid = deps()
    await processStripeEvent(event('invoice.paid', invoice), paid.d)
    expect(paid.rows).toHaveLength(1)
    expect(paid.emails).toEqual([])

    const failed = deps({ retrieveSubscription: vi.fn(async () => subscription({ status: 'past_due' })) })
    await processStripeEvent(event('invoice.payment_failed', invoice), failed.d)
    expect(failed.emails).toEqual(['payment_failed'])

    const oneOff = deps()
    await expect(processStripeEvent(event('invoice.paid', { parent: null }), oneOff.d)).resolves.toEqual({ status: 'ignored' })
  })
})
