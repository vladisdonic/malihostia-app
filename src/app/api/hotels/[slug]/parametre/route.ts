import { NextResponse } from 'next/server'
import { getUser } from '@/lib/auth/session'
import { getPremiumCategories, viewerHasPremium } from '@/lib/catalog/premium'
import { captureError } from '@/lib/sentry/capture-error'

// All parameters of a hotel for Premium members. The public (ISR) detail page
// only ever renders free values; Premium members load the rest from here.

const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function GET(_req: Request, { params }: RouteContext<'/api/hotels/[slug]/parametre'>) {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  if (!(await viewerHasPremium())) return NextResponse.json({ error: 'premium_required' }, { status: 403, headers: NO_STORE })
  const { slug } = await params
  try {
    const categories = await getPremiumCategories(slug)
    if (!categories) return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
    return NextResponse.json({ categories }, { headers: NO_STORE })
  } catch (err) {
    await captureError(err, 'premium-parameters', { slug }, { userId: user.id })
    return NextResponse.json({ error: 'failed' }, { status: 500, headers: NO_STORE })
  }
}
