'use client'

import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js'
// The /pure entry does not inject Stripe.js on import (254 kB on every page
// that can show the paywall); it loads on the first payment only.
import type { Stripe } from '@stripe/stripe-js'
import { loadStripe } from '@stripe/stripe-js/pure'
import { publicEnv } from '@/lib/env'

// Stripe Embedded Checkout inside the paywall sheet (payment without leaving
// the page). Stripe.js is loaded only when a payment actually starts.

let stripePromise: Promise<Stripe | null> | undefined

function getStripe(): Promise<Stripe | null> {
  stripePromise ??= publicEnv.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
    ? loadStripe(publicEnv.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, { locale: 'sk' })
    : Promise.resolve(null)
  return stripePromise
}

export function stripeAvailable(): boolean {
  return !!publicEnv.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
}

export function EmbeddedPayment({ clientSecret, onComplete }: { clientSecret: string; onComplete: () => void }) {
  return (
    <div className="pm-checkout" data-testid="embedded-checkout">
      <EmbeddedCheckoutProvider stripe={getStripe()} options={{ clientSecret, onComplete }}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  )
}
