import { NextResponse } from 'next/server'
import { sk } from '@/copy/sk'
import { isCronAuthorized } from '@/lib/auth/cron'
import { publicEnv } from '@/lib/env'
import { sendEmail } from '@/lib/email/send'
import { BillingEmail } from '@/lib/email/templates/BillingEmail'
import { decideInvite } from '@/lib/reviews/invitations'
import { captureError } from '@/lib/sentry/capture-error'
import { createAdminClient } from '@/lib/supabase/admin'

// Daily: "Ako ste sa mali?" e-mails for booking clicks older than 14 days.

export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const db = createAdminClient()
  const { data: due, error } = await db
    .from('review_invitations')
    .select('id, user_id, hotel_id, clicked_at, hotels(name, slug, city, status)')
    .is('sent_at', null)
    .lte('send_after', new Date().toISOString())
    .limit(200)
  if (error) {
    await captureError(new Error(error.message), 'cron-review-invitations')
    return NextResponse.json({ error: 'query failed' }, { status: 500 })
  }
  const counts = { send: 0, skip_no_consent: 0, skip_reviewed: 0, skip_hotel_hidden: 0, failed: 0 }
  for (const inv of due ?? []) {
    const hotel = inv.hotels as unknown as { name: string; slug: string; city: string; status: string } | null
    try {
      const [{ data: profile }, { count: reviews }, { data: user }] = await Promise.all([
        db.from('profiles').select('marketing_consent').eq('user_id', inv.user_id).maybeSingle(),
        db.from('reviews').select('id', { count: 'exact', head: true }).eq('user_id', inv.user_id).eq('hotel_id', inv.hotel_id).gte('created_at', inv.clicked_at),
        db.auth.admin.getUserById(inv.user_id),
      ])
      const decision = decideInvite({ consent: profile?.marketing_consent === true, reviewedSinceClick: (reviews ?? 0) > 0, hotelPublished: hotel?.status === 'published' })
      if (decision === 'send' && hotel && user.user?.email) {
        const t = sk.email.reviewInvite
        await sendEmail({
          to: user.user.email,
          subject: t.subject(hotel.name),
          react: BillingEmail({
            preview: t.body(hotel.city)[0],
            heading: t.heading(hotel.name),
            paragraphs: t.body(hotel.city),
            cta: { label: t.cta, href: `${publicEnv.NEXT_PUBLIC_SITE_URL}/recenzia/${hotel.slug}` },
            eyebrow: t.eyebrow,
            why: t.why,
          }),
        })
      }
      counts[decision]++
      await db.from('review_invitations').update({ sent_at: new Date().toISOString() }).eq('id', inv.id)
    } catch (err) {
      counts.failed++
      await captureError(err, 'cron-review-invitations-user', { invitationId: inv.id }, { userId: inv.user_id })
    }
  }
  return NextResponse.json(counts)
}
