import 'server-only'
import { createElement } from 'react'
import { sk } from '@/copy/sk'
import { publicEnv } from '@/lib/env'
import { sendEmail } from '@/lib/email/send'
import { BillingEmail } from '@/lib/email/templates/BillingEmail'
import { captureError } from '@/lib/sentry/capture-error'
import { createAdminClient } from '@/lib/supabase/admin'

/** Tells the requester how the editor decided (manual claims only). Never throws. */
export async function notifyClaimDecision(claimId: string, approved: boolean): Promise<void> {
  try {
    const db = createAdminClient()
    const { data: claim } = await db.from('hotel_claims').select('user_id, hotel_id, hotels!inner(name)').eq('id', claimId).single()
    if (!claim) return
    const { data: user } = await db.auth.admin.getUserById(claim.user_id)
    const to = user.user?.email
    if (!to) return
    const hotel = (claim.hotels as unknown as { name: string }).name
    const t = sk.email.claimDecision
    const site = publicEnv.NEXT_PUBLIC_SITE_URL
    const content = approved
      ? { subject: t.approvedSubject(hotel), heading: t.approvedHeading(hotel), paragraphs: t.approvedBody, cta: { label: t.approvedCta, href: `${site}/hotelier/${claim.hotel_id}` } }
      : { subject: t.rejectedSubject(hotel), heading: t.rejectedHeading, paragraphs: t.rejectedBody, cta: { label: t.rejectedCta, href: `${site}/pre-hotely` } }
    await sendEmail({
      to,
      subject: content.subject,
      react: createElement(BillingEmail, { preview: content.paragraphs[0], heading: content.heading, paragraphs: content.paragraphs, cta: content.cta, eyebrow: t.eyebrow, why: t.why }),
    })
  } catch (err) {
    await captureError(err, 'hotelier-claim-email', { claimId })
  }
}
