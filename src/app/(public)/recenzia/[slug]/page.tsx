import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { sk } from '@/copy/sk'
import { getViewer, requireUser } from '@/lib/auth/session'
import { CatalogUnavailableError, getAttributes, getHotel } from '@/lib/catalog/queries'
import { familyAges } from '@/lib/domain/age'
import { slovakDate } from '@/lib/format/sk'
import { reviewSteps } from '@/lib/reviews/questions'
import { reviewableMonths } from '@/lib/reviews/schema'
import { createClient } from '@/lib/supabase/server'
import { ReviewWizard } from '@/components/review/ReviewWizard'

export const metadata: Metadata = { title: 'Recenzia', robots: { index: false, follow: false } }

export default async function ReviewPage({ params }: PageProps<'/recenzia/[slug]'>) {
  const { slug } = await params
  const user = await requireUser(`/recenzia/${slug}`)
  const [hotel, attributes, viewer] = await Promise.all([
    getHotel(slug).catch((err) => {
      if (err instanceof CatalogUnavailableError) return null
      throw err
    }),
    getAttributes(),
    getViewer(),
  ])
  if (!hotel) notFound()

  const supabase = await createClient()
  const { count } = await supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('status', 'published')

  const months = reviewableMonths(slovakDate(new Date())).slice(0, 6)
  const label = (m: string) => {
    const [y, mm] = m.split('-').map(Number)
    return `${sk.review.months[mm - 1]} ${y}`
  }
  // Ages in the middle of the stay month, from the family profile.
  const agesByMonth = Object.fromEntries(months.map((m) => [m, viewer?.children.length ? familyAges(viewer.children, `${m}-15`) : []]))
  const firstName = viewer?.displayName?.trim().split(/\s+/)[0] ?? null

  return (
    <ReviewWizard
      hotel={{ slug: hotel.slug, name: hotel.name }}
      steps={reviewSteps(attributes)}
      months={months.map((m) => ({ value: m, label: label(m) }))}
      agesByMonth={agesByMonth}
      firstName={firstName}
      publishedReviews={count ?? 0}
    />
  )
}
