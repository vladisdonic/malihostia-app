import 'server-only'
import { randomUUID } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * First free hotels.slug for `base` (base, base-2, …). `reserved` holds slugs
 * already handed out in the same batch but not inserted yet.
 */
export async function uniqueSlug(base: string, excludeId?: string, reserved?: Set<string>): Promise<string> {
  const db = createAdminClient()
  const root = base || 'hotel'
  for (let i = 1; i < 50; i++) {
    const candidate = i === 1 ? root : `${root}-${i}`
    if (reserved?.has(candidate)) continue
    const { data } = await db.from('hotels').select('id').eq('slug', candidate).maybeSingle()
    if (!data || data.id === excludeId) {
      reserved?.add(candidate)
      return candidate
    }
  }
  const fallback = `${root}-${randomUUID().slice(0, 6)}`
  reserved?.add(fallback)
  return fallback
}
