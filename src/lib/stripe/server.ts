import 'server-only'
import Stripe from 'stripe'
import { requireValue } from '@/lib/env'
import { serverEnv } from '@/lib/env.server'

let client: Stripe | undefined

/** Server-side Stripe client (secret key); pinned to the SDK's API version. */
export function stripe(): Stripe {
  client ??= new Stripe(requireValue(serverEnv().STRIPE_SECRET_KEY, 'STRIPE_SECRET_KEY'), {
    appInfo: { name: 'malihostia' },
    maxNetworkRetries: 2,
  })
  return client
}

/** The only price that grants Premium (brief §11: from env, never hardcoded). */
export function premiumPriceId(): string {
  return requireValue(serverEnv().STRIPE_PRICE_PREMIUM_YEARLY, 'STRIPE_PRICE_PREMIUM_YEARLY')
}

export function stripeConfigured(): boolean {
  const env = serverEnv()
  return !!env.STRIPE_SECRET_KEY && !!env.STRIPE_PRICE_PREMIUM_YEARLY
}
