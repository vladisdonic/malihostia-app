'use server'

import * as z from 'zod'
import { sk } from '@/copy/sk'
import { trackServer } from '@/lib/analytics/track-server'
import { parseQuestionnaireAnswers } from '@/lib/domain/questionnaire'
import { findQuestionnaire, loadQuestionnaire } from '@/lib/questionnaire/load'
import { hashToken } from '@/lib/questionnaire/token'
import { captureError } from '@/lib/sentry/capture-error'
import { createAdminClient } from '@/lib/supabase/admin'

// Public questionnaire actions. The token in the form is the only credential;
// writes go through the service role (submit_hotel_questionnaire RPC) after
// it was checked.

export type QuestionnaireState = {
  status: 'idle' | 'error' | 'done'
  message: string | null
  count?: number
  /** Echo of the form so React's post-action reset does not wipe the answers. */
  values?: Record<string, string>
}

const t = sk.questionnaire
const respondentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().min(1).max(120),
})

function formObject(form: FormData): Record<string, string> {
  return Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')) as Record<string, string>
}

export async function submitQuestionnaire(_prev: QuestionnaireState, form: FormData): Promise<QuestionnaireState> {
  const values = formObject(form)
  const token = values.token ?? ''
  const lookup = await loadQuestionnaire(token)
  if (lookup.state !== 'open') return { status: 'error', message: t.errors.unavailable }
  const q = lookup.questionnaire

  const { answers, invalid } = parseQuestionnaireAnswers(q.attributes, values)
  if (invalid.length) {
    const labels = q.attributes.filter((a) => invalid.includes(a.key)).map((a) => a.label)
    return { status: 'error', message: t.errors.invalid(labels.join(', ')), values }
  }
  if (!answers.length) return { status: 'error', message: t.errors.empty, values }
  const respondent = respondentSchema.safeParse({ name: values.name, role: values.role })
  if (!respondent.success) return { status: 'error', message: t.errors.respondent, values }
  if (values.confirm !== 'on') return { status: 'error', message: t.errors.confirm, values }

  const { data, error } = await createAdminClient().rpc('submit_hotel_questionnaire', {
    p_token_hash: hashToken(token),
    p_answers: answers.map((a) => ({ attribute_id: q.attributeIds[a.key], value: a.value, detail: a.detail })),
    p_name: respondent.data.name,
    p_role: respondent.data.role,
  })
  if (error) {
    if (error.message.includes('questionnaire unavailable')) return { status: 'error', message: t.errors.unavailable }
    await captureError(error, 'questionnaire-submit', { questionnaireId: q.id })
    return { status: 'error', message: t.errors.failed, values }
  }
  await trackServer('questionnaire_submit', { answers: data }, '/dotaznik')
  return { status: 'done', message: null, count: data }
}

export async function optOutOfQuestionnaires(_prev: QuestionnaireState, form: FormData): Promise<QuestionnaireState> {
  const q = await findQuestionnaire(String(form.get('token') ?? ''))
  // Same answer for unknown links: nothing to enumerate.
  if (!q) return { status: 'done', message: t.optOutDone }
  const { error } = await createAdminClient().from('hotels').update({ questionnaire_opt_out_at: new Date().toISOString() }).eq('id', q.hotelId).is('questionnaire_opt_out_at', null)
  if (error) {
    await captureError(error, 'questionnaire-opt-out', { questionnaireId: q.id })
    return { status: 'error', message: t.errors.failed }
  }
  return { status: 'done', message: t.optOutDone }
}
