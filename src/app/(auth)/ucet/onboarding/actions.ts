'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth/session'
import { familySchema, type FamilyInput } from '@/lib/family/schema'
import { captureError } from '@/lib/sentry/capture-error'
import { createClient } from '@/lib/supabase/server'

export async function saveFamily(input: FamilyInput): Promise<{ ok: true } | { ok: false }> {
  const user = await requireUser('/ucet/onboarding')
  const now = new Date()
  const parsed = familySchema({ year: now.getFullYear(), month: now.getMonth() + 1 }).safeParse(input)
  if (!parsed.success) return { ok: false }

  // RLS scopes every statement to the signed-in user.
  const supabase = await createClient()
  const { error: delError } = await supabase.from('children').delete().eq('user_id', user.id)
  if (delError) {
    await captureError(delError, 'onboarding-children-delete', {}, { userId: user.id })
    return { ok: false }
  }
  if (parsed.data.children.length) {
    const { error } = await supabase.from('children').insert(
      parsed.data.children.map((c) => ({ user_id: user.id, birth_year: c.birthYear, birth_month: c.birthMonth })),
    )
    if (error) {
      await captureError(error, 'onboarding-children-insert', {}, { userId: user.id })
      return { ok: false }
    }
  }
  const { error: profileError } = await supabase
    .from('profiles')
    .update({ home_city: parsed.data.homeCity, onboarded_at: new Date().toISOString() })
    .eq('user_id', user.id)
  if (profileError) {
    await captureError(profileError, 'onboarding-profile', {}, { userId: user.id })
    return { ok: false }
  }
  revalidatePath('/ucet')
  return { ok: true }
}
