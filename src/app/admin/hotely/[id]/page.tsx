import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { getAdminHotel, listRegionsForAdmin } from '@/lib/admin/queries'
import { parsePhotos } from '@/lib/catalog/photos'
import { AGE_BANDS, CATEGORY_KEYS } from '@/lib/domain/types'
import { formatDate, slovakDate } from '@/lib/format/sk'
import { AttributeForm } from '@/components/admin/AttributeForm'
import { ExtractionPanel } from '@/components/admin/ExtractionPanel'
import { HotelForm } from '@/components/admin/HotelForm'
import { PhotosSection } from '@/components/admin/PhotosSection'
import { PricingSection } from '@/components/admin/PricingSection'
import { SuggestionsReview } from '@/components/admin/SuggestionsReview'

// AI extraction can take up to a minute (crawl + model).
export const maxDuration = 120

export async function generateMetadata({ params }: PageProps<'/admin/hotely/[id]'>): Promise<Metadata> {
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) return {}
  const data = await getAdminHotel(id.data)
  return data ? { title: data.hotel.name } : {}
}

export default async function AdminHotelPage({ params }: PageProps<'/admin/hotely/[id]'>) {
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) notFound()
  const [data, regions] = await Promise.all([getAdminHotel(id.data), listRegionsForAdmin()])
  if (!data) notFound()
  const { hotel, attributes, values, suggestions, runs, rules, priceSuggestions, bandScores, questionnaire } = data
  const valuesObj = Object.fromEntries(values)
  const known = attributes.filter((a) => values.get(a.key)?.value !== null && values.has(a.key)).length
  const region = hotel.regions as unknown as { name: string; slug: string } | null
  const t = sk.admin.detail

  return (
    <div className="adm-page">
      <Link className="mx-link w-fit" href="/admin/hotely">
        {t.back}
      </Link>
      <div className="adm-head">
        <div>
          <h1 className="mx-h1">{hotel.name}</h1>
          <p className="mx-small">
            {hotel.city} · {region?.name} · {sk.admin.status[hotel.status as 'draft' | 'published' | 'hidden']}
            {hotel.is_demo ? ` · ${sk.admin.hotels.demo}` : ''} · {t.lastVerified(hotel.last_verified_at ? formatDate(slovakDate(hotel.last_verified_at)) : null)}
          </p>
        </div>
        {hotel.status === 'published' ? (
          <Link className="mh-btn mh-btn-secondary mh-btn-sm no-underline" href={`/hotel/${hotel.slug}`} target="_blank">
            {t.view}
          </Link>
        ) : null}
      </div>

      <section className="adm-card adm-scores" aria-label={t.scores}>
        <div>
          <p className="adm-label">{t.coverage}</p>
          <p className="mx-h2">
            {known} / {attributes.length}
          </p>
        </div>
        {AGE_BANDS.map((b) => (
          <div key={b} className={`mh-band-${sk.ageBands[b].token}`}>
            <p className="adm-label">
              <i className="adm-band" /> {sk.ageBands[b].label}
            </p>
            <p className="mx-h2">{bandScores[b].score ?? '–'}</p>
            <p className="mx-small">{Math.round(bandScores[b].coverage * 100)} %</p>
          </div>
        ))}
      </section>

      <ExtractionPanel hotelId={hotel.id} website={hotel.website} runs={runs} />
      {questionnaire || hotel.questionnaire_opt_out_at ? (
        <section className="adm-card" aria-labelledby="adm-questionnaire" data-testid="questionnaire-status">
          <h2 id="adm-questionnaire" className="mx-h3">
            {t.questionnaire.title}
          </h2>
          {questionnaire ? (
            <p className="mx-body">
              {t.questionnaire.sent(questionnaire.email, formatDate(slovakDate(questionnaire.sent_at)))}{' '}
              {questionnaire.opened_at ? `${t.questionnaire.opened(formatDate(slovakDate(questionnaire.opened_at)))} ` : ''}
              {questionnaire.submitted_at
                ? t.questionnaire.submitted(formatDate(slovakDate(questionnaire.submitted_at)))
                : new Date(questionnaire.expires_at) > new Date()
                  ? t.questionnaire.expires(formatDate(slovakDate(questionnaire.expires_at)))
                  : t.questionnaire.expired}
            </p>
          ) : null}
          {hotel.questionnaire_opt_out_at ? <p className="mx-body">{t.questionnaire.optedOut}</p> : null}
        </section>
      ) : null}
      <SuggestionsReview hotelId={hotel.id} suggestions={suggestions} attributes={attributes} values={valuesObj} />

      <section className="adm-card" aria-labelledby="adm-basics">
        <h2 id="adm-basics" className="mx-h3">
          {t.basics}
        </h2>
        <HotelForm
          regions={regions}
          hotel={{
            id: hotel.id,
            name: hotel.name,
            slug: hotel.slug,
            region_id: hotel.region_id,
            city: hotel.city,
            property_type: hotel.property_type,
            stars: hotel.stars,
            website: hotel.website,
            phone: hotel.phone,
            email: hotel.email,
            address: hotel.address,
            lat: hotel.lat,
            lng: hotel.lng,
            short_description: hotel.short_description,
            highlights: hotel.highlights,
            warning: hotel.warning,
            price_from_eur: hotel.price_from_eur === null ? null : Number(hotel.price_from_eur),
            accepts_recreation_vouchers: hotel.accepts_recreation_vouchers,
            pets_allowed: hotel.pets_allowed,
            status: hotel.status,
          }}
        />
      </section>

      <section className="adm-card" aria-labelledby="adm-attrs">
        <h2 id="adm-attrs" className="mx-h3">
          {sk.admin.attributes.title}
        </h2>
        <p className="mx-small">{sk.admin.attributes.lead}</p>
        {CATEGORY_KEYS.map((c) => {
          const list = attributes.filter((a) => a.categoryKey === c)
          const filled = list.filter((a) => values.get(a.key)?.value !== undefined && values.get(a.key)?.value !== null).length
          return (
            <details key={c} className="adm-cat">
              <summary>
                <b>{sk.categories[c]}</b> <span className="mx-small">{filled} / {list.length}</span>
              </summary>
              {list.map((a) => (
                <AttributeForm key={a.key} hotelId={hotel.id} attr={a} value={values.get(a.key)} />
              ))}
            </details>
          )
        })}
      </section>

      <PricingSection hotelId={hotel.id} rules={rules} suggestions={priceSuggestions} today={slovakDate(new Date())} />
      <PhotosSection hotelId={hotel.id} photos={parsePhotos(hotel.photos)} />
    </div>
  )
}
