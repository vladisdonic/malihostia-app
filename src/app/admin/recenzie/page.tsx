import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { sk } from '@/copy/sk'
import { photoUrl } from '@/lib/catalog/photos'
import { attributeFromRow } from '@/lib/domain/attributes'
import { CATEGORY_KEYS } from '@/lib/domain/types'
import { kidsText } from '@/lib/format/sk'
import { createClient } from '@/lib/supabase/server'
import { ModerateReviewForm } from '@/components/admin/ModerationForms'

export const metadata: Metadata = { title: sk.admin.reviews.title }
// Publishing recomputes parameters and may rescore the hotel.
export const maxDuration = 60

function month(iso: string): string {
  const [y, m] = iso.split('-').map(Number)
  return `${sk.review.months[m - 1]} ${y}`
}

export default async function AdminReviewsPage() {
  const supabase = await createClient()
  const [{ data: reviews }, { data: attrs }] = await Promise.all([
    supabase
      .from('reviews')
      .select('id, author_name, stay_month, kids_ages, category_ratings, answers, text, photos, rating, created_at, hotels(name, slug, id)')
      .eq('status', 'pending')
      .order('created_at'),
    supabase.from('attributes').select('key, category_key, label, help_text, value_type, unit, enum_options, normalizer, weights, dealbreaker, applies_when, is_premium, is_filterable, is_free_filter, review_question, sort'),
  ])
  const questions = new Map((attrs ?? []).map((r) => attributeFromRow(r)).map((a) => [a.key, a.reviewQuestion ?? a.label]))
  const t = sk.admin.reviews

  return (
    <div className="adm-page">
      <h1 className="mx-h1">{t.title}</h1>
      <p className="mx-small">{t.guidelines}</p>
      {!reviews?.length ? <p className="mx-body">{t.empty}</p> : null}
      {(reviews ?? []).map((r) => {
        const hotel = r.hotels as unknown as { name: string; slug: string; id: string } | null
        const answers = Object.entries((r.answers as Record<string, boolean | string>) ?? {})
        const ratings = r.category_ratings as Partial<Record<string, number>>
        const photos = (r.photos as { path: string }[]) ?? []
        return (
          <article key={r.id} className="adm-card" data-testid="review-pending">
            <div className="adm-head">
              <div>
                <h2 className="mx-h3">{hotel ? <Link href={`/admin/hotely/${hotel.id}`}>{hotel.name}</Link> : '—'}</h2>
                <p className="mx-small">
                  {t.stay(month(r.stay_month), r.kids_ages.length ? kidsText(r.kids_ages) : 'bez detí')} · {'★'.repeat(r.rating)} · {t.byline(r.author_name)}
                </p>
              </div>
            </div>
            {r.text ? <p className="mx-body text-ink" style={{ whiteSpace: 'pre-line' }}>{r.text}</p> : null}
            {answers.length ? (
              <>
                <p className="adm-label">{t.answers}</p>
                <ul className="adm-list">
                  {answers.map(([k, v]) => (
                    <li key={k}>
                      {questions.get(k) ?? k} <b>{v === true ? sk.review.yes : v === false ? sk.review.no : sk.review.dontKnow}</b>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <p className="adm-label">{t.ratings}</p>
            <p className="mx-small">
              {CATEGORY_KEYS.filter((c) => ratings[c])
                .map((c) => `${sk.categories[c]} ${ratings[c]}/5`)
                .join(' · ')}
            </p>
            {photos.length ? (
              <div className="adm-photos">
                {photos.map((p) => (
                  <div key={p.path} className="adm-photo-img">
                    <Image src={photoUrl(p.path, 'review-photos')} alt="" fill sizes="200px" />
                  </div>
                ))}
              </div>
            ) : null}
            <ModerateReviewForm id={r.id} />
          </article>
        )
      })}
    </div>
  )
}
