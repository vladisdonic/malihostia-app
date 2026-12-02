'use server'

import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import type { ActionState } from '@/app/admin/actions'
import { publishBlockers } from '@/lib/admin/publish'
import { sendQuestionnaires } from '@/lib/questionnaire/send'
import { revalidateCatalog } from '@/lib/admin/rescore'
import { requireEditor } from '@/lib/auth/editor'
import { captureError } from '@/lib/sentry/capture-error'
import { createClient } from '@/lib/supabase/server'

// Bulk actions on the admin hotel list. Publishing writes through the
// editor's client (RLS is_editor()); questionnaires use the service role
// after requireEditor() (hotel_questionnaires has no client write policy).

const t = sk.admin.publish
const MAX_BATCH = 100

const bulkSchema = z.object({ decision: z.enum(['publish', 'questionnaire']), ids: z.array(z.uuid()).min(1).max(MAX_BATCH) })
// Each questionnaire is an e-mail; keep one action well inside the time limit.
const MAX_QUESTIONNAIRES = 50

/** Bulk actions of /admin/hotely: publish, or e-mail questionnaires. */
export async function hotelsBulk(prev: ActionState, form: FormData): Promise<ActionState> {
  return form.get('decision') === 'questionnaire' ? sendHotelQuestionnaires(prev, form) : publishHotels(prev, form)
}

async function sendHotelQuestionnaires(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/hotely')
  const parsed = bulkSchema.safeParse({ decision: form.get('decision'), ids: form.getAll('ids') })
  if (!parsed.success) return { ok: false, message: sk.admin.hotels.nothingSelected }
  const ids = parsed.data.ids.slice(0, MAX_QUESTIONNAIRES)
  const notProcessed = parsed.data.ids.length - ids.length
  try {
    const outcome = await sendQuestionnaires(ids, editor.id)
    if (!outcome.ok) return { ok: false, message: t.questionnaire.notConfigured }
    revalidatePath('/admin/hotely')
    const result = t.questionnaire.result(outcome.sent, outcome.skipped.map((s) => `${s.name} (${t.questionnaire.skip[s.reason]})`))
    return { ok: true, message: notProcessed ? `${result} ${t.questionnaire.notProcessed(notProcessed, MAX_QUESTIONNAIRES)}` : result }
  } catch (err) {
    await captureError(err, 'admin-hotels-questionnaire', { count: ids.length }, { userId: editor.id })
    return { ok: false, message: sk.admin.errors.failed }
  }
}

/** Publishes the selected hotels that have complete basics; reports the rest with reasons. */
async function publishHotels(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/hotely')
  const parsed = bulkSchema.safeParse({ decision: form.get('decision'), ids: form.getAll('ids') })
  if (!parsed.success) return { ok: false, message: sk.admin.hotels.nothingSelected }
  const supabase = await createClient()

  const { data: hotels, error } = await supabase
    .from('hotels')
    .select('id, name, property_type, lat, lng, region_id, city, website, phone, status')
    .in('id', parsed.data.ids)
  if (error) {
    await captureError(error, 'admin-hotels-publish-load', {}, { userId: editor.id })
    return { ok: false, message: sk.admin.errors.failed }
  }

  const ready: string[] = []
  const blocked: string[] = []
  for (const h of hotels) {
    if (h.status === 'published') continue
    const blockers = publishBlockers(h)
    if (blockers.length) blocked.push(`${h.name} (${blockers.map((b) => t.blockers[b]).join(', ')})`)
    else ready.push(h.id)
  }

  let published = 0
  if (ready.length) {
    const { data, error: updateError } = await supabase.from('hotels').update({ status: 'published' }).in('id', ready).select('id')
    if (updateError) {
      await captureError(updateError, 'admin-hotels-publish', { count: ready.length }, { userId: editor.id })
      return { ok: false, message: sk.admin.errors.failed }
    }
    published = data.length
    revalidateCatalog()
  }
  revalidatePath('/admin/hotely')
  return { ok: true, message: t.result(published, blocked) }
}
