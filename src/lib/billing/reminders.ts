// Which subscriptions get the "renews in 7 days" e-mail (brief §11). Pure so
// the window rules are unit-tested; the cron route only does I/O.

export const REMINDER_DAYS = 7

export interface ReminderCandidate {
  status: string
  cancel_at_period_end: boolean
  current_period_end: string
  renewal_reminder_sent_for: string | null
}

export function needsRenewalReminder(s: ReminderCandidate, now: Date): boolean {
  if (s.status !== 'active' && s.status !== 'trialing') return false
  if (s.cancel_at_period_end) return false
  const end = Date.parse(s.current_period_end)
  if (!(end > now.getTime())) return false
  if (end - now.getTime() > REMINDER_DAYS * 86_400_000) return false
  // One reminder per billing period; a renewed period re-arms it.
  return s.renewal_reminder_sent_for === null || Date.parse(s.renewal_reminder_sent_for) !== end
}
