import { NextResponse } from 'next/server'
import * as z from 'zod'
import { CONSENT_TEXT_VERSION, TERMS_VERSION } from '@/lib/billing/consent'
import { getOrCreateCustomer, recordConsent } from '@/lib/billing/store'
import { getUser } from '@/lib/auth/session'
import { safeRedirect } from '@/lib/security/safe-redirect'
import { captureError } from '@/lib/sentry/capture-error'
import { premiumPriceId, stripe, stripeConfigured } from '@/lib/stripe/server'
import { createClient } from '@/lib/supabase/server'

// Creates an embedded Checkout Session for the yearly Premium subscription.
// The consumer-law consent is required here and stored with the session id.

const bodySchema = z.object({
  consent: z.literal(true),
  returnTo: z.string().max(500).optional(),
})

export async function POST(req: Request) {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })
  if (!stripeConfigured()) return NextResponse.json({ error: 'unavailable' }, { status: 503 })

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'invalid' }, { status: 400 })

  const supabase = await createClient()
  const { data: premium } = await supabase.rpc('has_premium')
  if (premium === true) return NextResponse.json({ error: 'already_premium' }, { status: 409 })

  const origin = new URL(req.url).origin
  const returnTo = safeRedirect(parsed.data.returnTo, '/')
  try {
    const customer = await getOrCreateCustomer(user.id, user.email ?? null)
    const session = await stripe().checkout.sessions.create({
      ui_mode: 'embedded_page',
      mode: 'subscription',
      line_items: [{ price: premiumPriceId(), quantity: 1 }],
      customer,
      customer_update: { address: 'auto', name: 'auto' },
      client_reference_id: user.id,
      subscription_data: { metadata: { user_id: user.id } },
      allow_promotion_codes: true,
      automatic_tax: { enabled: true },
      locale: 'sk',
      redirect_on_completion: 'if_required',
      return_url: `${origin}/premium/navrat?session_id={CHECKOUT_SESSION_ID}&dalej=${encodeURIComponent(returnTo)}`,
      metadata: { terms_version: TERMS_VERSION, consent_text_version: CONSENT_TEXT_VERSION },
    })
    await recordConsent({
      userId: user.id,
      stripeCustomerId: customer,
      checkoutSessionId: session.id,
      termsVersion: TERMS_VERSION,
      consentTextVersion: CONSENT_TEXT_VERSION,
    })
    return NextResponse.json({ clientSecret: session.client_secret, sessionId: session.id }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    await captureError(err, 'stripe-checkout-create', {}, { userId: user.id })
    return NextResponse.json({ error: 'checkout_failed' }, { status: 502 })
  }
}
