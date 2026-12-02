// Review invitations (brief §12): X days after a booking click, only for
// signed-in users with consent, and never after they already reviewed.

export const INVITE_DELAY_DAYS = 14

export function inviteSendAfter(clickedAt: Date): Date {
  return new Date(clickedAt.getTime() + INVITE_DELAY_DAYS * 86_400_000)
}

export type InviteDecision = 'send' | 'skip_no_consent' | 'skip_reviewed' | 'skip_hotel_hidden'

export function decideInvite(input: { consent: boolean; reviewedSinceClick: boolean; hotelPublished: boolean }): InviteDecision {
  if (!input.hotelPublished) return 'skip_hotel_hidden'
  if (input.reviewedSinceClick) return 'skip_reviewed'
  if (!input.consent) return 'skip_no_consent'
  return 'send'
}
