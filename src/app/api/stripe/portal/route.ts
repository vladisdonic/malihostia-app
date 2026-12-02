import { NextResponse } from 'next/server'
import { customerIdForUser } from '@/lib/billing/store'
import { getUser } from '@/lib/auth/session'
import { captureError } from '@/lib/sentry/capture-error'
import { stripe } from '@/lib/stripe/server'

// Customer Portal (cancel, change card, invoices). Posted from /ucet as a
// plain form, so it works without JavaScript; answers with a 303 redirect.

export async function POST(req: Request) {
  const origin = new URL(req.url).origin
  const user = await getUser()
  if (!user) return NextResponse.redirect(`${origin}/prihlasenie?dalej=%2Fucet`, 303)
  const customer = await customerIdForUser(user.id)
  if (!customer) return NextResponse.redirect(`${origin}/ucet`, 303)
  try {
    const session = await stripe().billingPortal.sessions.create({ customer, return_url: `${origin}/ucet`, locale: 'sk' })
    return NextResponse.redirect(session.url, 303)
  } catch (err) {
    await captureError(err, 'stripe-portal', {}, { userId: user.id })
    return NextResponse.redirect(`${origin}/ucet?predplatne=chyba`, 303)
  }
}
