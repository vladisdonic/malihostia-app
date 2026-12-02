import { NextResponse } from 'next/server'
import * as z from 'zod'
import { isBot, recordHotelEvent, sessionHash } from '@/lib/analytics/events'
import { trackServer } from '@/lib/analytics/track-server'
import { getHotel } from '@/lib/catalog/queries'
import { serverEnv } from '@/lib/env.server'
import { captureError } from '@/lib/sentry/capture-error'
import { inviteSendAfter } from '@/lib/reviews/invitations'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// Affiliate redirect (brief §17): logs an outbound click without PII, then
// sends the visitor to the partner. Booking stays free, no paywall here.

const querySchema = z.object({ p: z.enum(['booking', 'web']).catch('booking') })

export async function GET(req: Request, { params }: RouteContext<'/go/[slug]'>) {
  const { slug } = await params
  const { p } = querySchema.parse(Object.fromEntries(new URL(req.url).searchParams))
  const hotel = await getHotel(slug).catch(() => null)
  if (!hotel) return NextResponse.redirect(new URL('/', req.url), 302)

  const env = serverEnv()
  const target =
    p === 'booking' && env.AFFILIATE_BOOKING_AID
      ? `https://www.booking.com/searchresults.sk.html?${new URLSearchParams({
          ss: `${hotel.name}, ${hotel.city}`,
          aid: env.AFFILIATE_BOOKING_AID,
        })}`
      : new URL(`/hotel/${hotel.slug}`, req.url).toString()

  if (env.SUPABASE_SERVICE_ROLE_KEY) {
    if (!isBot(req.headers.get('user-agent'))) {
      await Promise.all([
        recordHotelEvent({ hotelId: hotel.id, event: 'outbound_click', sessionHash: sessionHash(req), partner: p }),
        trackServer('outbound_click', { hotel: hotel.slug, partner: p }, `/hotel/${hotel.slug}`),
      ])
    }

    // Signed-in visitors may get a review invitation after the stay (only
    // sent with their consent, see /api/cron/review-invitations).
    const { data: auth } = await (await createClient()).auth.getUser()
    if (auth.user) {
      const now = new Date()
      const { error: inviteError } = await createAdminClient()
        .from('review_invitations')
        .upsert({ user_id: auth.user.id, hotel_id: hotel.id, clicked_at: now.toISOString(), send_after: inviteSendAfter(now).toISOString() }, { onConflict: 'user_id,hotel_id', ignoreDuplicates: true })
      if (inviteError) await captureError(new Error(inviteError.message), 'go-review-invitation', { slug }, { userId: auth.user.id })
    }
  }

  return NextResponse.redirect(target, 302)
}
