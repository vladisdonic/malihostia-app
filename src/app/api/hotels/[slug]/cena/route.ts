import { NextResponse } from 'next/server'
import { getUser } from '@/lib/auth/session'
import { getPricingRules, viewerHasPremium } from '@/lib/catalog/premium'
import { estimateStayPrice, stayInputSchema } from '@/lib/domain/pricing'
import { slovakDate } from '@/lib/format/sk'
import { captureError } from '@/lib/sentry/capture-error'

// Family price calculator (Premium). Pricing rules are readable only with
// Premium (RLS), so the estimate is computed here, on the server.

const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function POST(req: Request, { params }: RouteContext<'/api/hotels/[slug]/cena'>) {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  if (!(await viewerHasPremium())) return NextResponse.json({ error: 'premium_required' }, { status: 403, headers: NO_STORE })
  const input = stayInputSchema.safeParse(await req.json().catch(() => null))
  if (!input.success) return NextResponse.json({ error: 'invalid' }, { status: 400, headers: NO_STORE })
  const { slug } = await params
  try {
    const pricing = await getPricingRules(slug)
    if (!pricing) return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
    const estimate = estimateStayPrice(pricing.rules, input.data, slovakDate(new Date()))
    return NextResponse.json({ estimate }, { headers: NO_STORE })
  } catch (err) {
    await captureError(err, 'premium-price', { slug }, { userId: user.id })
    return NextResponse.json({ error: 'failed' }, { status: 500, headers: NO_STORE })
  }
}
