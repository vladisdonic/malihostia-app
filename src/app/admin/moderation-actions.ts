'use server'

import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { revalidateCatalog } from '@/lib/admin/rescore'
import { requireEditor } from '@/lib/auth/editor'
import { notifyClaimDecision } from '@/lib/hotelier/notify'
import { applyEditSuggestion, decideClaim } from '@/lib/hotelier/store'
import { aggregateHotelAnswers, grantReviewRewards } from '@/lib/reviews/store'
import { captureError } from '@/lib/sentry/capture-error'
import { createClient } from '@/lib/supabase/server'
import type { ActionState } from './actions'

// Review moderation (brief §12) and data reports. Publishing recomputes the
// hotel's parent-reported parameters and grants the review reward.

const uuid = z.uuid()

export async function moderateReview(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/recenzie')
  const id = uuid.safeParse(form.get('id'))
  const decision = z.enum(['publish', 'reject']).safeParse(form.get('decision'))
  const note = String(form.get('note') ?? '').trim().slice(0, 500) || null
  if (!id.success || !decision.success) return { ok: false, message: sk.admin.errors.invalid }
  const supabase = await createClient()
  const { data: review, error } = await supabase
    .from('reviews')
    .update(
      decision.data === 'publish'
        ? { status: 'published', published_at: new Date().toISOString(), moderation_note: note }
        : { status: 'rejected', published_at: null, moderation_note: note },
    )
    .eq('id', id.data)
    .eq('status', 'pending')
    .select('hotel_id, user_id')
    .maybeSingle()
  if (error || !review) {
    if (error) await captureError(error, 'admin-review-moderate', { reviewId: id.data }, { userId: editor.id })
    return { ok: false, message: sk.admin.errors.failed }
  }
  revalidatePath('/admin/recenzie')
  if (decision.data === 'reject') return { ok: true, message: sk.admin.reviews.rejected }
  try {
    const aggregated = await aggregateHotelAnswers(review.hotel_id)
    const rewards = review.user_id ? await grantReviewRewards(review.user_id) : 0
    revalidateCatalog()
    return { ok: true, message: sk.admin.reviews.published(aggregated.changed.length, aggregated.reported.length, rewards) }
  } catch (err) {
    await captureError(err, 'admin-review-effects', { reviewId: id.data }, { userId: editor.id })
    revalidateCatalog()
    return { ok: false, message: sk.admin.errors.failed }
  }
}

export async function resolveReport(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/nahlasenia')
  const id = uuid.safeParse(form.get('id'))
  const status = z.enum(['resolved', 'dismissed']).safeParse(form.get('status'))
  if (!id.success || !status.success) return { ok: false, message: sk.admin.errors.invalid }
  const supabase = await createClient()
  const { error } = await supabase
    .from('data_reports')
    .update({ status: status.data, resolved_by: editor.id, resolved_at: new Date().toISOString() })
    .eq('id', id.data)
  if (error) return { ok: false, message: sk.admin.errors.failed }
  revalidatePath('/admin/nahlasenia')
  return { ok: true, message: sk.admin.saved }
}

export async function decideClaimAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/hotelieri')
  const id = uuid.safeParse(form.get('id'))
  const decision = z.enum(['approve', 'reject']).safeParse(form.get('decision'))
  if (!id.success || !decision.success) return { ok: false, message: sk.admin.errors.invalid }
  try {
    const result = await decideClaim(id.data, decision.data === 'approve', editor.id)
    if (result !== 'taken') await notifyClaimDecision(id.data, result === 'approved')
    revalidatePath('/admin/hotelieri')
    const t = sk.admin.claims
    return { ok: true, message: result === 'approved' ? t.approved : result === 'rejected' ? t.rejected : t.taken }
  } catch (err) {
    await captureError(err, 'admin-claim-decide', { claimId: id.data }, { userId: editor.id })
    return { ok: false, message: sk.admin.errors.failed }
  }
}

export async function decideEditAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/hotelieri')
  const id = uuid.safeParse(form.get('id'))
  const decision = z.enum(['approve', 'reject']).safeParse(form.get('decision'))
  if (!id.success || !decision.success) return { ok: false, message: sk.admin.errors.invalid }
  try {
    await applyEditSuggestion(id.data, decision.data === 'approve', editor.id)
    revalidatePath('/admin/hotelieri')
    if (decision.data === 'approve') revalidateCatalog()
    return { ok: true, message: decision.data === 'approve' ? sk.admin.claims.editApproved : sk.admin.claims.editRejected }
  } catch (err) {
    await captureError(err, 'admin-hotel-edit-decide', { suggestionId: id.data }, { userId: editor.id })
    return { ok: false, message: sk.admin.errors.failed }
  }
}
