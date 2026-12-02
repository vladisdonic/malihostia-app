'use server'

import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import type { ActionState } from '@/app/admin/actions'
import { applySuggestions } from '@/lib/admin/apply-suggestions'
import { revalidateCatalog } from '@/lib/admin/rescore'
import { requireEditor } from '@/lib/auth/editor'
import { captureError } from '@/lib/sentry/capture-error'
import { createClient } from '@/lib/supabase/server'

// Bulk review of OSM surroundings suggestions (one region at a time).

const t = sk.admin.surroundings
// A region of ~80 hotels × 8 parameters.
const MAX_BATCH = 2000

const bulkSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  ids: z.array(z.uuid()).min(1).max(MAX_BATCH),
})

export async function decideSurroundings(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/okolie')
  const parsed = bulkSchema.safeParse({ decision: form.get('decision'), ids: form.getAll('ids') })
  if (!parsed.success) return { ok: false, message: t.nothingSelected }
  const { decision, ids } = parsed.data

  if (decision === 'reject') {
    const supabase = await createClient()
    let rejected = 0
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await supabase
        .from('attribute_suggestions')
        .update({ status: 'rejected', reviewed_by: editor.id, reviewed_at: new Date().toISOString() })
        .in('id', ids.slice(i, i + 100))
        .eq('origin', 'osm')
        .eq('status', 'pending')
        .select('id')
      if (error) {
        await captureError(error, 'admin-surroundings-reject', {}, { userId: editor.id })
        return { ok: false, message: sk.admin.errors.failed }
      }
      rejected += data.length
    }
    revalidatePath('/admin/okolie')
    return { ok: true, message: t.rejected(rejected) }
  }

  const { error: failure, approved } = await applySuggestions(ids, editor.id)
  if (failure) {
    await captureError(new Error(failure), 'admin-surroundings-approve', { count: ids.length }, { userId: editor.id })
    return { ok: false, message: sk.admin.errors.failed }
  }
  revalidateCatalog()
  revalidatePath('/admin/okolie')
  return { ok: true, message: t.approved(approved) }
}
