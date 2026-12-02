import { describe, expect, it } from 'vitest'
import { needsRenewalReminder, type ReminderCandidate } from './reminders'

const now = new Date('2027-09-19T12:00:00Z')
const base: ReminderCandidate = {
  status: 'active',
  cancel_at_period_end: false,
  current_period_end: '2027-09-26T10:00:00.000Z',
  renewal_reminder_sent_for: null,
}

describe('needsRenewalReminder', () => {
  it('reminds within 7 days of renewal', () => {
    expect(needsRenewalReminder(base, now)).toBe(true)
    expect(needsRenewalReminder({ ...base, status: 'trialing' }, now)).toBe(true)
  })

  it('waits until the 7-day window', () => {
    expect(needsRenewalReminder({ ...base, current_period_end: '2027-09-27T10:00:00.000Z' }, now)).toBe(false)
  })

  it('skips ended periods, cancelled and inactive subscriptions', () => {
    expect(needsRenewalReminder({ ...base, current_period_end: '2027-09-19T06:00:00.000Z' }, now)).toBe(false)
    expect(needsRenewalReminder({ ...base, cancel_at_period_end: true }, now)).toBe(false)
    expect(needsRenewalReminder({ ...base, status: 'past_due' }, now)).toBe(false)
  })

  it('sends one reminder per period and re-arms for the next one', () => {
    expect(needsRenewalReminder({ ...base, renewal_reminder_sent_for: base.current_period_end }, now)).toBe(false)
    expect(needsRenewalReminder({ ...base, renewal_reminder_sent_for: '2026-09-26T10:00:00+00:00' }, now)).toBe(true)
    // Postgres returns "+00:00" instead of "Z" – same instant.
    expect(needsRenewalReminder({ ...base, renewal_reminder_sent_for: '2027-09-26T10:00:00+00:00' }, now)).toBe(false)
  })
})
