import 'server-only'
import { rescoreHotels } from '@/lib/admin/rescore'
import { createAdminClient } from '@/lib/supabase/admin'
import { emailMatchesWebsite } from './claim'

export type ClaimOutcome = { status: 'approved' } | { status: 'pending' } | { status: 'taken' } | { status: 'duplicate' }

export async function requestClaim(input: { hotelId: string; userId: string; mode: 'email' | 'phone'; message: string | null }): Promise<ClaimOutcome> {
  const db = createAdminClient()
  const { data: hotel, error } = await db.from('hotels').select('website').eq('id', input.hotelId).single()
  if (error || !hotel) throw new Error(error?.message ?? 'hotel not found')
  // Read the current auth record: a session alone does not prove its e-mail.
  const { data: auth, error: authError } = await db.auth.admin.getUserById(input.userId)
  if (authError || !auth.user) throw new Error(authError?.message ?? 'user not found')
  const automatic = input.mode === 'email' && !!auth.user.email_confirmed_at && emailMatchesWebsite(auth.user.email, hotel.website)
  const { data, error: claimError } = await db.rpc('request_hotel_claim', {
    p_hotel_id: input.hotelId, p_user_id: input.userId, p_automatic: automatic, p_message: input.message ?? '',
    p_expected_email: auth.user.email ?? '', p_expected_website: hotel.website ?? '',
  })
  if (claimError) throw new Error(claimError.message)
  if (data !== 'approved' && data !== 'pending' && data !== 'taken' && data !== 'duplicate') throw new Error('unexpected claim outcome')
  return { status: data }
}

export async function decideClaim(claimId: string, approve: boolean, editorId: string): Promise<'approved' | 'rejected' | 'taken'> {
  const { data, error } = await createAdminClient().rpc('decide_hotel_claim', {
    p_claim_id: claimId, p_approve: approve, p_editor_id: editorId,
  })
  if (error) throw new Error(error.message)
  if (data !== 'approved' && data !== 'rejected' && data !== 'taken') throw new Error('unexpected claim decision')
  return data
}

/** Publication and moderation commit together; retries can finish rescoring. */
export async function applyEditSuggestion(id: string, approve: boolean, editorId: string): Promise<void> {
  const { data, error } = await createAdminClient().rpc('decide_hotel_edit', {
    p_id: id, p_approve: approve, p_editor_id: editorId,
  })
  if (error) throw new Error(error.message)
  if (approve) await rescoreHotels([data])
}
