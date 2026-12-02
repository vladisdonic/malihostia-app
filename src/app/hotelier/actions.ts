'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { parseAttributeInput } from '@/lib/admin/attribute-input'
import { loadAttributesFresh } from '@/lib/admin/rescore'
import { getViewer } from '@/lib/auth/session'
import { requestClaim, type ClaimOutcome } from '@/lib/hotelier/store'
import { captureError } from '@/lib/sentry/capture-error'
import { createClient } from '@/lib/supabase/server'

// Hotelier actions (brief §13): claiming a profile and proposing values.
// Proposals go to hotel_edit_suggestions (RLS: owner only), never directly
// into hotel_attributes; an editor approves them in the admin.

export type ClaimState = { outcome: ClaimOutcome['status'] | 'error' | null; message?: string; values?: { message: string } }

const claimSchema = z.object({
  hotelId: z.uuid(),
  mode: z.enum(['email', 'phone']),
  message: z.string().trim().max(500),
})

export async function claimHotel(_prev: ClaimState, form: FormData): Promise<ClaimState> {
  const viewer = await getViewer()
  if (!viewer) return { outcome: 'error', message: sk.hotelier.error }
  const parsed = claimSchema.safeParse({ hotelId: form.get('hotelId'), mode: form.get('mode'), message: form.get('message') ?? '' })
  if (!parsed.success) return { outcome: 'error', message: sk.hotelier.error }
  // The editor needs a name and a number to call back.
  if (parsed.data.mode === 'phone' && parsed.data.message.length < 5) {
    return { outcome: 'error', message: sk.hotelier.messageLabel, values: { message: parsed.data.message } }
  }
  try {
    // No revalidation: hotelier pages are dynamic, and re-rendering the claim
    // page now would redirect past the "Hotovo" step.
    const result = await requestClaim({ hotelId: parsed.data.hotelId, userId: viewer.id, mode: parsed.data.mode, message: parsed.data.message || null })
    return { outcome: result.status }
  } catch (err) {
    await captureError(err, 'hotelier-claim', { hotelId: parsed.data.hotelId }, { userId: viewer.id })
    return { outcome: 'error', message: sk.hotelier.error, values: { message: parsed.data.message } }
  }
}

export type EditState = { ok: boolean; message: string | null; key?: string }

const editSchema = z.object({
  hotelId: z.uuid(),
  key: z.string().min(1).max(80),
  value: z.string().max(300),
  detail: z.string().trim().max(300),
  evidence: z.union([z.literal(''), z.url({ protocol: /^https?$/ }).max(500)]),
})

export async function suggestEdit(_prev: EditState, form: FormData): Promise<EditState> {
  const viewer = await getViewer()
  if (!viewer) return { ok: false, message: sk.hotelier.error }
  const parsed = editSchema.safeParse({
    hotelId: form.get('hotelId'),
    key: form.get('key'),
    value: form.get('value') ?? '',
    detail: form.get('detail') ?? '',
    evidence: String(form.get('evidence') ?? '').trim(),
  })
  if (!parsed.success) return { ok: false, message: sk.hotelier.edit.invalid }
  const attr = (await loadAttributesFresh()).find((a) => a.key === parsed.data.key)
  if (!attr) return { ok: false, message: sk.hotelier.edit.invalid }
  const value = parseAttributeInput(attr, parsed.data.value)
  if (!value.ok || value.value === null) return { ok: false, message: sk.hotelier.edit.invalid }

  const supabase = await createClient()
  // One open proposal per parameter; the editor sees the latest one.
  const { data: open } = await supabase.from('hotel_edit_suggestions').select('id').eq('hotel_id', parsed.data.hotelId).eq('attribute_id', attr.id).eq('status', 'pending').limit(1)
  if (open?.length) return { ok: true, message: sk.hotelier.edit.sent, key: attr.key }
  const { error } = await supabase.from('hotel_edit_suggestions').insert({
    hotel_id: parsed.data.hotelId,
    attribute_id: attr.id,
    proposed_value: value.value,
    proposed_detail: parsed.data.detail || null,
    evidence_url: parsed.data.evidence || null,
    submitted_by: viewer.id,
  })
  if (error) {
    // RLS rejects non-owners; nothing else is expected here.
    await captureError(error, 'hotelier-suggest-edit', { hotelId: parsed.data.hotelId, key: attr.key }, { userId: viewer.id })
    return { ok: false, message: sk.hotelier.error }
  }
  revalidatePath(`/hotelier/${parsed.data.hotelId}`)
  return { ok: true, message: sk.hotelier.edit.sent, key: attr.key }
}

/** Sign out and back in with the hotel's e-mail address (instant claim). */
export async function switchAccount(form: FormData): Promise<void> {
  const hotelId = z.uuid().safeParse(form.get('hotelId'))
  const next = hotelId.success ? `/hotelier/prevziat?hotel=${hotelId.data}` : '/hotelier/prevziat'
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect(`/prihlasenie?dalej=${encodeURIComponent(next)}`)
}
