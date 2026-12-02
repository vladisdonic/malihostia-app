'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { requireUser } from '@/lib/auth/session'
import { cancelSubscriptionsForUser } from '@/lib/billing/store'
import { captureError } from '@/lib/sentry/capture-error'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

const confirmSchema = z.object({ confirm: z.literal(sk.account.deleteWord) })

export type DeleteState = { error: string | null }

/**
 * GDPR erasure: deleting the auth user cascades to profile, children, lists,
 * alerts and subscriptions rows; reviews stay but lose user_id and byline
 * (reviews_anonymize_author trigger). A running Stripe subscription is
 * cancelled first, otherwise it would keep charging a deleted account.
 */
export async function deleteAccount(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const user = await requireUser('/ucet')
  if (!confirmSchema.safeParse({ confirm: String(form.get('confirm') ?? '').trim() }).success) {
    return { error: sk.account.deleteConfirmLabel }
  }
  try {
    await cancelSubscriptionsForUser(user.id)
  } catch (err) {
    await captureError(err, 'account-delete-cancel-subscription', {}, { userId: user.id })
    return { error: sk.account.deleteFailed }
  }
  const { error } = await createAdminClient().auth.admin.deleteUser(user.id)
  if (error) {
    await captureError(error, 'account-delete', {}, { userId: user.id })
    return { error: sk.account.deleteFailed }
  }
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}

const invitesSchema = z.object({ invites: z.enum(['on']).optional() })

/** Review invitations (brief §12) are sent only with this explicit consent. */
export async function setReviewInvites(form: FormData): Promise<void> {
  const user = await requireUser('/ucet')
  const parsed = invitesSchema.safeParse({ invites: form.get('invites') ?? undefined })
  if (!parsed.success) return
  const on = parsed.data.invites === 'on'
  const supabase = await createClient()
  const { error } = await supabase
    .from('profiles')
    .update({ marketing_consent: on, marketing_consent_at: on ? new Date().toISOString() : null })
    .eq('user_id', user.id)
  if (error) await captureError(error, 'account-review-invites', {}, { userId: user.id })
  revalidatePath('/ucet')
}
