import 'server-only'
import { createElement } from 'react'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { hotelValues, loadAttributesFresh } from '@/lib/admin/rescore'
import { questionnaireAttributes } from '@/lib/domain/questionnaire'
import { sendEmail } from '@/lib/email/send'
import { BillingEmail } from '@/lib/email/templates/BillingEmail'
import { publicEnv } from '@/lib/env'
import { formatDate, slovakDate } from '@/lib/format/sk'
import { OPERATOR } from '@/lib/legal/operator'
import { captureError } from '@/lib/sentry/capture-error'
import { createAdminClient } from '@/lib/supabase/admin'
import { hashToken, newToken } from './token'

// Sends hotel questionnaires (import phase 2, §C). Called by an editor
// action after requireEditor(); writes go through the service role because
// hotel_questionnaires has no client write policies.

export type SkipReason = 'no_email' | 'opted_out' | 'recent' | 'no_questions' | 'send_failed'
export type SendOutcome =
  | { ok: true; sent: number; skipped: { name: string; reason: SkipReason }[] }
  | { ok: false; reason: 'not_configured' }

const RESEND_AFTER_DAYS = 7
const DAY = 86_400_000
const emailSchema = z.email().max(200)

/** About ten seconds per question, at least three minutes. */
const minutesFor = (questions: number) => Math.max(3, Math.ceil(questions / 6))

export async function sendQuestionnaires(hotelIds: readonly string[], editorId: string): Promise<SendOutcome> {
  const db = createAdminClient()
  const { data: hotels, error } = await db.from('hotels').select('id, name, email, questionnaire_opt_out_at').in('id', [...hotelIds])
  if (error) throw new Error(`hotels: ${error.message}`)

  const attributes = await loadAttributesFresh()
  const attributeId = new Map(attributes.map((a) => [a.key, a.id]))
  const keyOf = new Map(attributes.map((a) => [a.id, a.key]))
  const site = publicEnv.NEXT_PUBLIC_SITE_URL
  const t = sk.email.questionnaire
  const skipped: { name: string; reason: SkipReason }[] = []
  let sent = 0

  for (const h of hotels) {
    const email = emailSchema.safeParse(h.email?.trim())
    if (!email.success) {
      skipped.push({ name: h.name, reason: 'no_email' })
      continue
    }
    if (h.questionnaire_opt_out_at) {
      skipped.push({ name: h.name, reason: 'opted_out' })
      continue
    }
    const { data: open } = await db
      .from('hotel_questionnaires')
      .select('id')
      .eq('hotel_id', h.id)
      .is('submitted_at', null)
      .gt('sent_at', new Date(Date.now() - RESEND_AFTER_DAYS * DAY).toISOString())
      .limit(1)
    if (open?.length) {
      skipped.push({ name: h.name, reason: 'recent' })
      continue
    }

    const [values, pending] = await Promise.all([
      hotelValues(h.id),
      db.from('attribute_suggestions').select('attribute_id').eq('hotel_id', h.id).eq('status', 'pending'),
    ])
    if (pending.error) throw new Error(`attribute_suggestions: ${pending.error.message}`)
    const pendingKeys = new Set(pending.data.map((p) => keyOf.get(p.attribute_id)).filter((k): k is string => k !== undefined))
    const questions = questionnaireAttributes(attributes, values, pendingKeys)
    if (!questions.length) {
      skipped.push({ name: h.name, reason: 'no_questions' })
      continue
    }

    const token = newToken()
    const { data: row, error: insertError } = await db
      .from('hotel_questionnaires')
      .insert({ hotel_id: h.id, token_hash: hashToken(token), email: email.data, attribute_ids: questions.map((q) => attributeId.get(q.key)!), sent_by: editorId })
      .select('id, expires_at')
      .single()
    if (insertError) throw new Error(`hotel_questionnaires: ${insertError.message}`)

    const link = `${site}/dotaznik/${token}`
    const paragraphs = t.body(h.name, t.questions(questions.length), minutesFor(questions.length), formatDate(slovakDate(row.expires_at)))
    try {
      const result = await sendEmail({
        to: email.data,
        subject: t.subject(h.name),
        react: createElement(BillingEmail, {
          preview: paragraphs[1],
          heading: t.heading,
          paragraphs,
          cta: { label: t.cta, href: link },
          eyebrow: t.eyebrow,
          why: t.why(OPERATOR.name ?? 'Malí hostia'),
          unsubscribe: { label: t.unsubscribe, href: `${link}/odhlasit` },
        }),
      })
      if (!result.delivered) {
        await db.from('hotel_questionnaires').delete().eq('id', row.id)
        return { ok: false, reason: 'not_configured' }
      }
      sent++
    } catch (err) {
      await db.from('hotel_questionnaires').delete().eq('id', row.id)
      await captureError(err, 'questionnaire-send', { hotelId: h.id }, { userId: editorId })
      skipped.push({ name: h.name, reason: 'send_failed' })
    }
  }
  return { ok: true, sent, skipped }
}
