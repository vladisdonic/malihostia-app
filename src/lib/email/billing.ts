import type { BillingEmail as Kind } from '@/lib/billing/webhook'
import { sk } from '@/copy/sk'
import { formatDate, slovakDate } from '@/lib/format/sk'
import type { BillingEmailProps } from './templates/BillingEmail'

// Content of the billing e-mails (brief §11): confirmation, 7-day renewal
// reminder, failed payment, cancellation.

export type BillingEmailKind = Kind | 'renewal_reminder'

export interface BillingEmailInput {
  siteUrl: string
  /** End of the paid period (ISO). */
  periodEnd: string
  /** Formatted renewal amount, e.g. "14,90 €". */
  amount?: string
}

export function billingEmailContent(kind: BillingEmailKind, input: BillingEmailInput): BillingEmailProps & { subject: string } {
  const until = formatDate(slovakDate(input.periodEnd))
  const account = `${input.siteUrl}/ucet`
  switch (kind) {
    case 'premium_confirmed': {
      const c = sk.email.premiumConfirmed
      return { subject: c.subject, preview: c.body(until)[0], heading: c.heading, paragraphs: c.body(until), cta: { label: c.cta, href: `${input.siteUrl}/hladat` } }
    }
    case 'renewal_reminder': {
      const c = sk.email.renewalReminder
      const body = c.body(until, input.amount ?? '14,90 €')
      return { subject: c.subject, preview: body[0], heading: c.heading, paragraphs: body, cta: { label: c.cta, href: account } }
    }
    case 'payment_failed': {
      const c = sk.email.paymentFailed
      return { subject: c.subject, preview: c.body[0], heading: c.heading, paragraphs: c.body, cta: { label: c.cta, href: account } }
    }
    case 'cancellation_scheduled': {
      const c = sk.email.cancellationScheduled
      return { subject: c.subject, preview: c.body(until)[0], heading: c.heading, paragraphs: c.body(until), cta: { label: c.cta, href: account } }
    }
  }
}
