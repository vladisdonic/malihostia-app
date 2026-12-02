import { describe, expect, it } from 'vitest'
import { billingEmailContent } from './billing'

const input = { siteUrl: 'https://malihostia.sk', periodEnd: '2027-09-25T23:30:00Z', amount: '14,90 €' }

describe('billingEmailContent', () => {
  it('shows the period end as a Slovak calendar date', () => {
    // 23:30 UTC on the 25th is already the 26th in Bratislava.
    expect(billingEmailContent('premium_confirmed', input).paragraphs[0].replaceAll('\u00a0', ' ')).toContain('26. 9. 2027')
  })

  it('builds every billing e-mail with a call to action', () => {
    for (const kind of ['premium_confirmed', 'renewal_reminder', 'payment_failed', 'cancellation_scheduled'] as const) {
      const c = billingEmailContent(kind, input)
      expect(c.subject.length).toBeGreaterThan(5)
      expect(c.paragraphs.length).toBeGreaterThan(0)
      expect(c.cta.href.startsWith('https://malihostia.sk/')).toBe(true)
    }
    expect(billingEmailContent('renewal_reminder', input).paragraphs[0]).toContain('14,90 €')
    expect(billingEmailContent('renewal_reminder', { ...input, amount: undefined }).paragraphs[0]).toContain('14,90 €')
  })
})
