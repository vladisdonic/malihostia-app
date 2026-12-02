'use server'

import { redirect } from 'next/navigation'
import { requireEditor } from '@/lib/auth/editor'
import { createClient } from '@/lib/supabase/server'
import { captureError } from '@/lib/sentry/capture-error'
import { revalidateCatalog } from '@/lib/admin/rescore'
import { landingContentSchema } from '@/lib/seo/content-schema'
import { landingTargets } from '@/lib/seo/content'

export async function saveLandingContent(form: FormData) {
  const editor = await requireEditor('/admin/obsah')
  const faq = Array.from({ length: 5 }, (_, i) => ({ question: String(form.get(`question-${i}`) ?? '').trim(), answer: String(form.get(`answer-${i}`) ?? '').trim() })).filter((f) => f.question || f.answer)
  const parsed = landingContentSchema.safeParse({ path: form.get('path'), intro: form.get('intro'), faq })
  if (!parsed.success) redirect('/admin/obsah?error=1')
  const content = parsed.data
  if (!(await landingTargets()).some((t) => t.path === content.path)) redirect('/admin/obsah?error=1')
  const db = await createClient()
  const { error } = await db.from('landing_content').upsert(content)
  if (error) {
    await captureError(new Error(error.message), 'seo-save-content', {}, { userId: editor.id })
    redirect(`/admin/obsah?page=${encodeURIComponent(content.path)}&error=1`)
  }
  revalidateCatalog()
  redirect(`/admin/obsah?page=${encodeURIComponent(content.path)}&saved=1`)
}
