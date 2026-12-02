'use server'

import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { requireUser } from '@/lib/auth/session'
import { getAttributes } from '@/lib/catalog/queries'
import { photoUrl } from '@/lib/catalog/photos'
import { slovakDate } from '@/lib/format/sk'
import { reviewSteps } from '@/lib/reviews/questions'
import { overallRating, reviewSubmissionSchema, reviewText } from '@/lib/reviews/schema'
import { trackServer } from '@/lib/analytics/track-server'
import { captureError } from '@/lib/sentry/capture-error'
import { createClient } from '@/lib/supabase/server'

// Parent review submission (brief §12). Reviews start "pending" (RLS forces
// it); photos go to the author's own folder, resized and without metadata.

const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export type PhotoUpload = { ok: true; path: string; url: string } | { ok: false }

export async function uploadReviewPhoto(form: FormData): Promise<PhotoUpload> {
  const user = await requireUser('/')
  const file = form.get('file')
  if (!(file instanceof File) || !file.size || file.size > 15 * 1024 * 1024 || !PHOTO_TYPES.has(file.type)) return { ok: false }
  try {
    // rotate() applies EXIF orientation; sharp strips EXIF / GPS on output.
    const data = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer()
    const path = `${user.id}/${randomUUID()}.webp`
    const supabase = await createClient()
    const { error } = await supabase.storage.from('review-photos').upload(path, data, { contentType: 'image/webp', upsert: false })
    if (error) throw new Error(error.message)
    return { ok: true, path, url: photoUrl(path, 'review-photos') }
  } catch (err) {
    await captureError(err, 'review-photo-upload', {}, { userId: user.id })
    return { ok: false }
  }
}

export type SubmitResult = { ok: true } | { ok: false; error: 'invalid' | 'duplicate' | 'failed' }

export async function submitReview(input: unknown): Promise<SubmitResult> {
  const user = await requireUser('/')
  const attributes = await getAttributes()
  const asked = new Set(reviewSteps(attributes).flatMap((s) => s.questions.map((q) => q.key)))
  const parsed = reviewSubmissionSchema(slovakDate(new Date()), asked).safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid' }
  const r = parsed.data
  // Only the author's own uploads can be attached.
  if (r.photos.some((p) => !p.startsWith(`${user.id}/`))) return { ok: false, error: 'invalid' }

  const supabase = await createClient()
  const [{ data: hotel }, { data: profile }] = await Promise.all([
    supabase.from('hotels').select('id').eq('slug', r.hotelSlug).eq('status', 'published').maybeSingle(),
    supabase.from('profiles').select('display_name').eq('user_id', user.id).maybeSingle(),
  ])
  if (!hotel) return { ok: false, error: 'invalid' }

  const answers = Object.fromEntries(Object.entries(r.answers).map(([k, v]) => [k, v === 'unknown' ? 'unknown' : v === 'yes']))
  const firstName = profile?.display_name?.trim().split(/\s+/)[0]?.slice(0, 40) ?? null
  const { error } = await supabase.from('reviews').insert({
    user_id: user.id,
    hotel_id: hotel.id,
    author_name: r.publishName ? firstName : null,
    stay_month: `${r.stayMonth}-01`,
    kids_ages: r.kidsAges,
    category_ratings: r.categoryRatings,
    answers,
    text: reviewText(r.liked, r.notFor),
    photos: r.photos.map((path) => ({ path, alt: '' })),
    rating: overallRating(r.categoryRatings),
  })
  if (error) {
    if (error.code === '23505') return { ok: false, error: 'duplicate' }
    await captureError(error, 'review-submit', { hotel: r.hotelSlug }, { userId: user.id })
    return { ok: false, error: 'failed' }
  }
  await trackServer('review_submitted', { hotel: r.hotelSlug }, `/recenzia/${r.hotelSlug}`)
  return { ok: true }
}
