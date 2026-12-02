'use server'

import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import type { ActionState } from '@/app/admin/actions'
import { rescoreHotels } from '@/lib/admin/rescore'
import { slugify } from '@/lib/admin/slug'
import { uniqueSlug } from '@/lib/admin/unique-slug'
import { requireEditor } from '@/lib/auth/editor'
import { captureError } from '@/lib/sentry/capture-error'
import { createClient } from '@/lib/supabase/server'

// Review actions for OSM import candidates. Every write goes through the
// editor's client (RLS is_editor() + column grants); a candidate is claimed
// with a conditional status update first, so two editors never create the
// same hotel twice.

const t = sk.admin.import
const MAX_BATCH = 100

const bulkSchema = z.object({
  decision: z.enum(['create', 'reject']),
  ids: z.array(z.uuid()).min(1).max(MAX_BATCH),
})
const idSchema = z.uuid()

function refresh() {
  revalidatePath('/admin/import')
  revalidatePath('/admin/hotely')
}

export async function decideCandidates(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/import')
  const parsed = bulkSchema.safeParse({ decision: form.get('decision'), ids: form.getAll('ids') })
  if (!parsed.success) return { ok: false, message: t.nothingSelected }
  const { decision, ids } = parsed.data
  const supabase = await createClient()
  const now = new Date().toISOString()

  if (decision === 'reject') {
    const { data, error } = await supabase
      .from('hotel_import_candidates')
      .update({ status: 'rejected', decided_by: editor.id, decided_at: now })
      .in('id', ids)
      .eq('status', 'new')
      .select('id')
    if (error) {
      await captureError(error, 'admin-import-reject', {}, { userId: editor.id })
      return { ok: false, message: sk.admin.errors.failed }
    }
    refresh()
    return { ok: true, message: t.rejected(data.length) }
  }

  const { data: candidates, error } = await supabase
    .from('hotel_import_candidates')
    .select('id, name, property_type, stars, city, address, lat, lng, website, phone, email, region_id, status, gone_at, duplicate_of, match_hotel_id')
    .in('id', ids)
  if (error) {
    await captureError(error, 'admin-import-load', {}, { userId: editor.id })
    return { ok: false, message: sk.admin.errors.failed }
  }

  const reserved = new Set<string>()
  const createdHotels: string[] = []
  for (const c of candidates) {
    // Places removed from OSM (often closed) are not created; the editor can still reject them.
    if (c.status !== 'new' || c.gone_at || !c.region_id || !c.city || c.duplicate_of || c.match_hotel_id) continue

    // Claim the candidate before creating anything.
    const { data: claimed } = await supabase
      .from('hotel_import_candidates')
      .update({ status: 'created', decided_by: editor.id, decided_at: now })
      .eq('id', c.id)
      .eq('status', 'new')
      .select('id')
    if (!claimed?.length) continue

    const slug = await uniqueSlug(slugify(c.name), undefined, reserved)
    const { data: hotel, error: insertError } = await supabase
      .from('hotels')
      .insert({
        slug,
        name: c.name,
        property_type: c.property_type,
        stars: c.stars,
        region_id: c.region_id,
        city: c.city.slice(0, 120),
        address: c.address,
        lat: c.lat,
        lng: c.lng,
        website: c.website,
        phone: c.phone,
        email: c.email,
        status: 'draft',
        is_demo: false,
      })
      .select('id')
      .single()
    if (insertError || !hotel) {
      await captureError(insertError ?? new Error('no row'), 'admin-import-create', { candidateId: c.id }, { userId: editor.id })
      await supabase.from('hotel_import_candidates').update({ status: 'new', decided_by: null, decided_at: null }).eq('id', c.id)
      continue
    }
    const { error: linkError } = await supabase.from('hotel_import_candidates').update({ hotel_id: hotel.id }).eq('id', c.id)
    if (linkError) await captureError(linkError, 'admin-import-link-created', { candidateId: c.id, hotelId: hotel.id }, { userId: editor.id })
    createdHotels.push(hotel.id)
  }

  if (createdHotels.length) await rescoreHotels(createdHotels)
  refresh()
  return { ok: true, message: t.created(createdHotels.length, ids.length - createdHotels.length) }
}

/** The candidate is an existing hotel: link it instead of creating a new one. */
export async function linkCandidate(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/import')
  const id = idSchema.safeParse(form.get('id'))
  if (!id.success) return { ok: false, message: sk.admin.errors.invalid }
  const supabase = await createClient()
  const { data: c } = await supabase.from('hotel_import_candidates').select('match_hotel_id').eq('id', id.data).maybeSingle()
  if (!c?.match_hotel_id) return { ok: false, message: sk.admin.errors.invalid }
  const { data, error } = await supabase
    .from('hotel_import_candidates')
    .update({ status: 'linked', hotel_id: c.match_hotel_id, decided_by: editor.id, decided_at: new Date().toISOString() })
    .eq('id', id.data)
    .eq('status', 'new')
    .select('id')
  if (error || !data.length) {
    if (error) await captureError(error, 'admin-import-link', {}, { userId: editor.id })
    return { ok: false, message: sk.admin.errors.failed }
  }
  refresh()
  return { ok: true, message: t.linked }
}

/** "Not a duplicate": clear the flags for good (re-imports respect duplicate_dismissed_at). */
export async function dismissDuplicate(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/import')
  const id = idSchema.safeParse(form.get('id'))
  if (!id.success) return { ok: false, message: sk.admin.errors.invalid }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('hotel_import_candidates')
    .update({ duplicate_of: null, match_hotel_id: null, match_reason: null, duplicate_dismissed_at: new Date().toISOString() })
    .eq('id', id.data)
    .eq('status', 'new')
    .select('id')
  if (error || !data.length) {
    if (error) await captureError(error, 'admin-import-dismiss', {}, { userId: editor.id })
    return { ok: false, message: sk.admin.errors.failed }
  }
  refresh()
  return { ok: true, message: t.dismissed }
}
