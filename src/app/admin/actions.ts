'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import sharp from 'sharp'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { attributeFromRow, bandWeightsSchema, normalizerSchema } from '@/lib/domain/attributes'
import { parseAttributeInput } from '@/lib/admin/attribute-input'
import { runExtraction } from '@/lib/admin/extraction'
import { previewImpact, type ImpactRow } from '@/lib/admin/impact'
import { pricingApprovalSchema, suggestedChildRules } from '@/lib/admin/pricing-suggestion'
import { publishBlockers } from '@/lib/admin/publish'
import { applySuggestions } from '@/lib/admin/apply-suggestions'
import { effectiveMethodologyVersion, hotelValues, loadAttributesFresh, rescoreAllHotels, rescoreHotels, revalidateCatalog } from '@/lib/admin/rescore'
import { slugify } from '@/lib/admin/slug'
import { uniqueSlug } from '@/lib/admin/unique-slug'
import { requireEditor } from '@/lib/auth/editor'
import { captureError } from '@/lib/sentry/capture-error'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// Admin server actions. Every action checks the editor role first; catalogue
// writes go through the user's client, so the is_editor() RLS policies are
// enforced as well. Scores are recomputed by the engine after every change.

/** `values` echoes a rejected form so React's post-action reset does not wipe it. */
export type ActionState = { ok: boolean; message: string | null; values?: Record<string, string> }

const failed = (message: string = sk.admin.errors.failed): ActionState => ({ ok: false, message })
const done = (message: string = sk.admin.saved): ActionState => ({ ok: true, message })

const uuid = z.uuid()
// Missing form fields (e.g. not rendered on the "new hotel" form) are empty.
const blank = (v: unknown) => (v === undefined || v === null ? '' : v)
const optionalText = (max: number) =>
  z.preprocess(blank, z.string().trim().max(max)).transform((v) => (v === '' ? null : v))
const optionalNumber = (min: number, max: number) =>
  z
    .preprocess(blank, z.string().trim())
    .transform((v) => (v === '' ? null : Number(v.replace(',', '.'))))
    .pipe(z.number().min(min).max(max).nullable())
const triState = z.preprocess(blank, z.enum(['', 'true', 'false'])).transform((v) => (v === '' ? null : v === 'true'))

const hotelSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(80).optional(),
  region_id: uuid,
  city: z.string().trim().min(1).max(120),
  property_type: z.enum(['hotel', 'penzion', 'chata', 'rezort', 'aparthotel']),
  stars: optionalNumber(1, 5),
  website: optionalText(300).pipe(z.url({ protocol: /^https?$/ }).nullable()),
  phone: optionalText(40),
  email: optionalText(200).pipe(z.email().nullable()),
  address: optionalText(300),
  lat: optionalNumber(-90, 90),
  lng: optionalNumber(-180, 180),
  short_description: optionalText(600),
  highlights: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 3),
    ),
  warning: optionalText(200),
  price_from_eur: optionalNumber(0, 10_000),
  accepts_recreation_vouchers: triState,
  pets_allowed: triState,
  status: z.enum(['draft', 'published', 'hidden']).optional(),
})

function formObject(form: FormData): Record<string, string> {
  return Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')) as Record<string, string>
}

// ---- hotels ------------------------------------------------------------------------

export async function createHotel(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/hotely/novy')
  const parsed = hotelSchema.safeParse(formObject(form))
  if (!parsed.success) return { ...failed(sk.admin.errors.invalid), values: formObject(form) }
  const { slug: rawSlug, status: _status, ...fields } = parsed.data
  void _status
  const slug = await uniqueSlug(slugify(rawSlug || fields.name))
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('hotels')
    .insert({ ...fields, slug, status: 'draft', is_demo: false })
    .select('id')
    .single()
  if (error || !data) {
    await captureError(error ?? new Error('no row'), 'admin-hotel-create', {}, { userId: editor.id })
    return failed()
  }
  await rescoreHotels([data.id])
  redirect(`/admin/hotely/${data.id}`)
}

export async function updateHotel(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor()
  const id = uuid.safeParse(form.get('id'))
  const parsed = hotelSchema.safeParse(formObject(form))
  if (!id.success || !parsed.success) return { ...failed(sk.admin.errors.invalid), values: formObject(form) }
  const { slug: rawSlug, ...fields } = parsed.data
  if (fields.status === 'published') {
    const blockers = publishBlockers(fields)
    if (blockers.length) {
      const missing = blockers.map((b) => sk.admin.publish.blockers[b]).join(', ')
      return { ...failed(sk.admin.publish.blocked(missing)), values: formObject(form) }
    }
  }
  const slug = rawSlug ? slugify(rawSlug) : undefined
  if (slug) {
    const taken = await uniqueSlug(slug, id.data)
    if (taken !== slug) return { ...failed(sk.admin.errors.slugTaken), values: formObject(form) }
  }
  const supabase = await createClient()
  const { error } = await supabase
    .from('hotels')
    .update({ ...fields, ...(slug ? { slug } : {}) })
    .eq('id', id.data)
  if (error) {
    await captureError(error, 'admin-hotel-update', { hotelId: id.data }, { userId: editor.id })
    return failed()
  }
  revalidateCatalog()
  revalidatePath(`/admin/hotely/${id.data}`)
  return done()
}

// ---- AI extraction -------------------------------------------------------------------

export async function startExtraction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor()
  const hotelId = uuid.safeParse(form.get('hotelId'))
  const url = z.url({ protocol: /^https?$/ }).safeParse(String(form.get('url') ?? '').trim())
  if (!hotelId.success || !url.success) return failed(sk.admin.errors.url)
  const result = await runExtraction({ hotelId: hotelId.data, url: url.data, userId: editor.id })
  revalidatePath(`/admin/hotely/${hotelId.data}`)
  if (!result.ok) {
    if (result.error === 'model' || result.error === 'save') {
      await captureError(new Error(result.detail), 'admin-extraction', { hotelId: hotelId.data, stage: result.error }, { userId: editor.id })
    }
    return failed(result.error === 'url' ? sk.admin.errors.url : result.error === 'crawl' ? `${sk.admin.errors.crawl} (${result.detail})` : sk.admin.errors.model)
  }
  // Remember the website for the next run.
  const supabase = await createClient()
  await supabase.from('hotels').update({ website: url.data }).eq('id', hotelId.data).is('website', null)
  return done(sk.admin.extraction.done(result.suggestions, result.prices, result.dropped))
}

// ---- suggestions ------------------------------------------------------------------------

export async function decideSuggestions(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor()
  const hotelId = uuid.safeParse(form.get('hotelId'))
  const ids = z.array(uuid).min(1).safeParse(form.getAll('ids'))
  const decision = z.enum(['approve', 'reject']).safeParse(form.get('decision'))
  if (!hotelId.success || !ids.success || !decision.success) return failed(sk.admin.errors.invalid)
  if (decision.data === 'approve') {
    const { error: err } = await applySuggestions(ids.data, editor.id)
    if (err) {
      await captureError(new Error(err), 'admin-suggestions-approve', { hotelId: hotelId.data }, { userId: editor.id })
      return failed()
    }
    revalidateCatalog()
  } else {
    const supabase = await createClient()
    const { error } = await supabase
      .from('attribute_suggestions')
      .update({ status: 'rejected', reviewed_by: editor.id, reviewed_at: new Date().toISOString() })
      .in('id', ids.data)
      .eq('status', 'pending')
    if (error) return failed()
  }
  revalidatePath(`/admin/hotely/${hotelId.data}`)
  return done()
}

export async function approveEditedSuggestion(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor()
  const id = uuid.safeParse(form.get('id'))
  const hotelId = uuid.safeParse(form.get('hotelId'))
  const key = z.string().min(1).safeParse(form.get('key'))
  if (!id.success || !hotelId.success || !key.success) return failed(sk.admin.errors.invalid)
  const attr = (await loadAttributesFresh()).find((a) => a.key === key.data)
  if (!attr) return failed(sk.admin.errors.invalid)
  const value = parseAttributeInput(attr, String(form.get('value') ?? ''))
  if (!value.ok) return failed(sk.admin.errors.invalid)
  const detail = String(form.get('detail') ?? '').trim().slice(0, 300) || null
  const { error: err } = await applySuggestions([id.data], editor.id, { value: value.value, detail })
  if (err) return failed()
  revalidateCatalog()
  revalidatePath(`/admin/hotely/${hotelId.data}`)
  return done()
}

// ---- manual attribute edit -------------------------------------------------------------------

export async function saveAttribute(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor()
  const hotelId = uuid.safeParse(form.get('hotelId'))
  const key = z.string().min(1).safeParse(form.get('key'))
  const meta = z
    .object({
      source: z.enum(['editor', 'hotel', 'parents', 'ai', 'osm']),
      verification: z.enum(['verified', 'hotel_claimed', 'parents_reported', 'computed', 'unknown']),
      detail: optionalText(300),
      evidence_url: optionalText(500).pipe(z.url({ protocol: /^https?$/ }).nullable()),
      evidence_quote: optionalText(500),
    })
    .safeParse(formObject(form))
  if (!hotelId.success || !key.success || !meta.success) return failed(sk.admin.errors.invalid)
  const attr = (await loadAttributesFresh()).find((a) => a.key === key.data)
  if (!attr) return failed(sk.admin.errors.invalid)
  const value = parseAttributeInput(attr, String(form.get('value') ?? ''))
  if (!value.ok) return failed(sk.admin.errors.invalid)
  const verification = value.value === null ? 'unknown' : meta.data.verification === 'unknown' ? 'hotel_claimed' : meta.data.verification
  const supabase = await createClient()
  const now = new Date().toISOString()
  const { error } = await supabase.from('hotel_attributes').upsert(
    {
      hotel_id: hotelId.data,
      attribute_id: attr.id,
      value: value.value as never,
      detail: meta.data.detail,
      source: meta.data.source,
      verification,
      evidence_url: meta.data.evidence_url,
      evidence_quote: meta.data.evidence_quote,
      verified_at: verification === 'unknown' ? null : now,
      verified_by: verification === 'unknown' ? null : editor.id,
    },
    { onConflict: 'hotel_id,attribute_id' },
  )
  if (error) {
    await captureError(error, 'admin-attribute-save', { hotelId: hotelId.data, key: key.data }, { userId: editor.id })
    return failed()
  }
  if (verification === 'verified') await supabase.from('hotels').update({ last_verified_at: now }).eq('id', hotelId.data)
  await rescoreHotels([hotelId.data])
  revalidateCatalog()
  revalidatePath(`/admin/hotely/${hotelId.data}`)
  return done()
}

// ---- pricing ----------------------------------------------------------------------------------

export async function approvePricing(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor()
  const id = uuid.safeParse(form.get('id'))
  const hotelId = uuid.safeParse(form.get('hotelId'))
  const parsed = pricingApprovalSchema.safeParse({ ...formObject(form), extraAdultPrice: form.get('extraAdultPrice') || null })
  if (!id.success || !hotelId.success || !parsed.success) return failed(sk.admin.errors.invalid)
  const supabase = await createClient()
  const { data: suggestion } = await supabase.from('pricing_rule_suggestions').select('rule, status').eq('id', id.data).single()
  if (!suggestion || suggestion.status !== 'pending') return failed()
  const p = parsed.data
  const { error } = await supabase.from('pricing_rules').insert({
    hotel_id: hotelId.data,
    season_from: p.seasonFrom,
    season_to: p.seasonTo,
    room_type: p.roomType,
    base_price_2_adults_night: p.basePrice,
    board: p.board,
    child_rules: suggestedChildRules(suggestion.rule as Record<string, unknown>),
    extra_adult_price: p.extraAdultPrice,
    local_tax_per_adult_night: p.localTax,
    min_nights: p.minNights,
    source: 'ai',
    valid_checked_at: new Date().toISOString().slice(0, 10),
  })
  if (error) {
    await captureError(error, 'admin-pricing-approve', { hotelId: hotelId.data }, { userId: editor.id })
    return failed()
  }
  await supabase.from('pricing_rule_suggestions').update({ status: 'approved', reviewed_by: editor.id, reviewed_at: new Date().toISOString() }).eq('id', id.data)
  revalidatePath(`/admin/hotely/${hotelId.data}`)
  return done()
}

export async function rejectPricing(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor()
  const id = uuid.safeParse(form.get('id'))
  const hotelId = uuid.safeParse(form.get('hotelId'))
  if (!id.success || !hotelId.success) return failed(sk.admin.errors.invalid)
  const supabase = await createClient()
  await supabase.from('pricing_rule_suggestions').update({ status: 'rejected', reviewed_by: editor.id, reviewed_at: new Date().toISOString() }).eq('id', id.data)
  revalidatePath(`/admin/hotely/${hotelId.data}`)
  return done()
}

export async function deletePricingRule(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireEditor()
  const id = uuid.safeParse(form.get('id'))
  const hotelId = uuid.safeParse(form.get('hotelId'))
  if (!id.success || !hotelId.success) return failed(sk.admin.errors.invalid)
  const supabase = await createClient()
  const { error } = await supabase.from('pricing_rules').delete().eq('id', id.data)
  if (error) return failed()
  revalidatePath(`/admin/hotely/${hotelId.data}`)
  return done()
}

// ---- photos ------------------------------------------------------------------------------------

const photoSchema = z.object({
  path: z.string(),
  alt: z.string(),
  credit: z.string(),
  source: z.enum(['hotel', 'own', 'licensed']),
  width: z.number().optional(),
  height: z.number().optional(),
})
type Photo = z.infer<typeof photoSchema>

async function loadPhotos(hotelId: string): Promise<Photo[]> {
  const supabase = await createClient()
  const { data } = await supabase.from('hotels').select('photos').eq('id', hotelId).single()
  return z.array(photoSchema).catch([]).parse(data?.photos ?? [])
}

async function savePhotos(hotelId: string, photos: Photo[]): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase.from('hotels').update({ photos }).eq('id', hotelId)
  if (!error) {
    revalidateCatalog()
    revalidatePath(`/admin/hotely/${hotelId}`)
  }
  return !error
}

const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])

export async function uploadPhotos(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor()
  const hotelId = uuid.safeParse(form.get('hotelId'))
  const meta = z
    .object({ credit: z.string().trim().min(1).max(120), source: z.enum(['hotel', 'own', 'licensed']), alt: z.string().trim().max(200) })
    .safeParse(formObject(form))
  const files = form.getAll('files').filter((f): f is File => f instanceof File && f.size > 0)
  if (!hotelId.success || !meta.success || !files.length) return failed(sk.admin.errors.invalid)
  const supabase = await createClient()
  const photos = await loadPhotos(hotelId.data)
  for (const file of files) {
    if (!PHOTO_TYPES.has(file.type) || file.size > 15 * 1024 * 1024) return failed(sk.admin.errors.photo)
    try {
      // rotate() applies EXIF orientation; sharp drops all metadata (EXIF, GPS) on output.
      const { data, info } = await sharp(Buffer.from(await file.arrayBuffer()))
        .rotate()
        .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true })
      const path = `${hotelId.data}/${randomUUID()}.webp`
      const { error } = await supabase.storage.from('hotel-photos').upload(path, data, { contentType: 'image/webp', upsert: false })
      if (error) throw new Error(error.message)
      photos.push({ path, alt: meta.data.alt || file.name.replace(/\.[^.]+$/, ''), credit: meta.data.credit, source: meta.data.source, width: info.width, height: info.height })
    } catch (err) {
      await captureError(err, 'admin-photo-upload', { hotelId: hotelId.data }, { userId: editor.id })
      return failed(sk.admin.errors.photo)
    }
  }
  return (await savePhotos(hotelId.data, photos)) ? done() : failed()
}

export async function updatePhoto(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireEditor()
  const hotelId = uuid.safeParse(form.get('hotelId'))
  const input = z
    .object({
      path: z.string().min(1),
      op: z.enum(['meta', 'up', 'down', 'delete']),
      alt: z.string().trim().max(200).optional(),
      credit: z.string().trim().max(120).optional(),
      source: z.enum(['hotel', 'own', 'licensed']).optional(),
    })
    .safeParse(formObject(form))
  if (!hotelId.success || !input.success) return failed(sk.admin.errors.invalid)
  const photos = await loadPhotos(hotelId.data)
  const i = photos.findIndex((p) => p.path === input.data.path)
  if (i < 0) return failed()
  const { op } = input.data
  if (op === 'delete') {
    const supabase = await createClient()
    await supabase.storage.from('hotel-photos').remove([photos[i].path])
    photos.splice(i, 1)
  } else if (op === 'up' && i > 0) {
    ;[photos[i - 1], photos[i]] = [photos[i], photos[i - 1]]
  } else if (op === 'down' && i < photos.length - 1) {
    ;[photos[i + 1], photos[i]] = [photos[i], photos[i + 1]]
  } else if (op === 'meta') {
    photos[i] = {
      ...photos[i],
      alt: input.data.alt ?? photos[i].alt,
      credit: input.data.credit || photos[i].credit,
      source: input.data.source ?? photos[i].source,
    }
  }
  return (await savePhotos(hotelId.data, photos)) ? done() : failed()
}

// ---- methodology ------------------------------------------------------------------------------

const weightsInput = z.object({
  key: z.string().min(1),
  weights: bandWeightsSchema,
  normalizer: z.string().transform((s, ctx) => {
    try {
      return normalizerSchema.parse(JSON.parse(s))
    } catch {
      ctx.addIssue({ code: 'custom', message: 'normalizer' })
      return z.NEVER
    }
  }),
})

async function allHotelValues() {
  const db = createAdminClient()
  const { data: hotels, error } = await db.from('hotels').select('id, name')
  if (error) throw new Error(error.message)
  return Promise.all(hotels.map(async (h) => ({ id: h.id, name: h.name, values: await hotelValues(h.id) })))
}

export type ImpactPreview = { ok: true; rows: ImpactRow[]; changedHotels: number } | { ok: false; message: string }

export async function previewWeights(input: { key: string; weights: Record<string, number>; normalizer: string }): Promise<ImpactPreview> {
  await requireEditor()
  const parsed = weightsInput.safeParse(input)
  if (!parsed.success) return { ok: false, message: sk.admin.methodology.invalidNormalizer }
  const before = await loadAttributesFresh()
  const after = before.map((a) => (a.key === parsed.data.key ? { ...a, weights: parsed.data.weights, normalizer: parsed.data.normalizer } : a))
  try {
    // Validate the edited definition exactly like rows from the database.
    const edited = after.find((a) => a.key === parsed.data.key)
    if (!edited) return { ok: false, message: sk.admin.errors.invalid }
    const { rows, changedHotels } = previewImpact(await allHotelValues(), before, after)
    return { ok: true, rows, changedHotels }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : sk.admin.errors.failed }
  }
}

export async function saveWeights(_prev: ActionState, form: FormData): Promise<ActionState> {
  const editor = await requireEditor('/admin/metodika')
  const weights = Object.fromEntries(['0-2', '3-6', '7-12', '13+'].map((b) => [b, Number(String(form.get(`w_${b}`) ?? '').replace(',', '.'))]))
  const parsed = weightsInput.safeParse({ key: form.get('key'), weights, normalizer: String(form.get('normalizer') ?? '') })
  if (!parsed.success) return failed(sk.admin.methodology.invalidNormalizer)
  const note = String(form.get('note') ?? '').trim().slice(0, 500) || null
  const supabase = await createClient()
  const { data: row } = await supabase.from('attributes').select('id, weights, normalizer').eq('key', parsed.data.key).single()
  if (!row) return failed()
  const { error } = await supabase.from('attributes').update({ weights: parsed.data.weights, normalizer: parsed.data.normalizer }).eq('id', row.id)
  if (error) {
    await captureError(error, 'admin-weights-save', { key: parsed.data.key }, { userId: editor.id })
    return failed()
  }
  await supabase.from('methodology_changes').insert({
    attribute_id: row.id,
    before: { weights: row.weights, normalizer: row.normalizer },
    after: { weights: parsed.data.weights, normalizer: parsed.data.normalizer },
    note,
    changed_by: editor.id,
  })
  // Make sure the stored definition still parses before rescoring everything.
  const { data: fresh } = await supabase.from('attributes').select('*').eq('id', row.id).single()
  attributeFromRow(fresh)
  const n = await rescoreAllHotels()
  revalidateCatalog()
  revalidatePath('/admin/metodika')
  return done(sk.admin.methodology.rescored(n))
}

export async function rescoreEverything(): Promise<ActionState> {
  await requireEditor('/admin/metodika')
  const n = await rescoreAllHotels()
  revalidateCatalog()
  return done(sk.admin.methodology.rescored(n))
}

export async function currentMethodologyVersion(): Promise<string> {
  await requireEditor('/admin/metodika')
  return effectiveMethodologyVersion()
}

