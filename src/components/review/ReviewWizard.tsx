'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { sk } from '@/copy/sk'
import { submitReview, uploadReviewPhoto } from '@/app/(public)/recenzia/[slug]/actions'
import { ageBandForAge } from '@/lib/domain/age'
import type { CategoryKey } from '@/lib/domain/types'
import { ageWord, kidsText } from '@/lib/format/sk'
import type { ReviewStep } from '@/lib/reviews/questions'
import type { Answer } from '@/lib/reviews/schema'
import { cn } from '@/lib/utils/cn'
import { FilterChip } from '@/components/search/Chips'
import { Button } from '@/components/ui/Button'
import { CATEGORY_ICONS, Icon } from '@/components/ui/Icon'

// Parent review (Recenzia prototype): when → kids → 8 categories (yes/no/
// don't know + stars) → text → photos → thanks with the reward progress.

const MAX_PHOTOS = 6
const MAX_KIDS = 6

interface Props {
  hotel: { slug: string; name: string }
  steps: ReviewStep[]
  months: { value: string; label: string }[]
  /** Kids' ages per stay month (from the family profile), empty without a profile. */
  agesByMonth: Record<string, number[]>
  firstName: string | null
  publishedReviews: number
}

type Screen = 'when' | 'kids' | CategoryKey | 'text' | 'photos' | 'thanks'

function ageLabel(a: number): string {
  return a === 0 ? 'do 1 roka' : `${a} ${ageWord(a)}`
}

export function ReviewWizard({ hotel, steps, months, agesByMonth, firstName, publishedReviews }: Props) {
  const order: Screen[] = ['when', 'kids', ...steps.map((s) => s.category), 'text', 'photos']
  const total = order.length
  const [i, setI] = useState(0)
  const [month, setMonth] = useState<string | null>(null)
  const [kids, setKids] = useState<number[]>([])
  const [kidsTouched, setKidsTouched] = useState(false)
  const [answers, setAnswers] = useState<Record<string, Answer>>({})
  const [ratings, setRatings] = useState<Partial<Record<CategoryKey, number>>>({})
  const [liked, setLiked] = useState('')
  const [notFor, setNotFor] = useState('')
  const [publishName, setPublishName] = useState(true)
  const [photos, setPhotos] = useState<{ path: string; url: string }[]>([])
  const [photoError, setPhotoError] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [pending, start] = useTransition()

  const screen: Screen = done ? 'thanks' : order[i]
  const step = steps.find((s) => s.category === screen)
  const shownKids = kidsTouched || !month ? kids : (agesByMonth[month] ?? [])
  const go = (n: number) => {
    window.scrollTo({ top: 0 })
    setI(Math.max(0, Math.min(total - 1, n)))
  }
  const setKidAge = (k: number, delta: number) => {
    setKidsTouched(true)
    setKids(shownKids.map((a, j) => (j === k ? Math.max(0, Math.min(17, a + delta)) : a)))
  }

  const toggle = (key: string, value: Answer) =>
    setAnswers((a) => {
      const next = { ...a }
      if (next[key] === value) delete next[key]
      else next[key] = value
      return next
    })

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return
    setPhotoError(false)
    setUploading(true)
    for (const file of Array.from(files).slice(0, MAX_PHOTOS - photos.length)) {
      const form = new FormData()
      form.set('file', file)
      const res = await uploadReviewPhoto(form)
      if (res.ok) setPhotos((p) => [...p, { path: res.path, url: res.url }])
      else setPhotoError(true)
    }
    setUploading(false)
  }

  const submit = () => {
    setError(null)
    if (!Object.keys(ratings).length) return setError(sk.review.needRating)
    start(async () => {
      const res = await submitReview({
        hotelSlug: hotel.slug,
        stayMonth: month,
        kidsAges: shownKids,
        answers,
        categoryRatings: ratings,
        liked,
        notFor,
        publishName,
        photos: photos.map((p) => p.path),
      })
      if (res.ok) {
        window.scrollTo({ top: 0 })
        setDone(true)
      } else setError(res.error === 'duplicate' ? sk.review.duplicate : sk.review.failed)
    })
  }

  if (screen === 'thanks') {
    const done3 = publishedReviews % 3
    return (
      <div className="rv">
        <div className="rv-step" role="status" style={{ justifyContent: 'center' }}>
          <svg viewBox="0 0 220 150" width="220" height="150" role="img" aria-label="Ilustrácia: zárubňa s novou ryskou a srdiečkom">
            <path className="rv-ill-2" d="M10 140c60-6 140-6 200 0" />
            <rect x="30" y="4" width="34" height="136" rx="3" fill="var(--zarubna)" />
            <path className="rv-ill-2" d="M40 6c-2 40 2 90 0 132M52 6c2 40-2 90 0 132" />
            <path className="rv-ill" style={{ filter: 'url(#mxPencil)' }} d="M18 106h58M18 76h66M18 46h72" />
            <path className="rv-ill-acc" style={{ filter: 'url(#mxPencil)' }} d="M18 20c30-3 60 2 96-1" />
            <path d="M150 58c-8-11-25-6-21 7 3 9 21 18 21 18s18-9 21-18c4-13-13-18-21-7Z" fill="var(--marhula)" />
          </svg>
          <h1 className="mx-h1">{sk.review.thanksTitle}</h1>
          <p className="mx-body">{sk.review.thanksBody(hotel.name, shownKids.length ? kidsText([...shownKids].sort((a, b) => a - b)).replace(/^(deti|dieťa) /, '') : null)}</p>
          <div className="rv-reward">
            <p className="mx-eyebrow" style={{ color: 'var(--vres)' }}>
              {sk.review.rewardEyebrow}
            </p>
            <p className="mx-h3">{sk.review.rewardTitle}</p>
            <div className="rv-reward-row">
              <span className="rv-rticks" aria-hidden="true">
                {[0, 1, 2].map((t) => (
                  <i key={t} className={t < done3 ? 'on' : undefined} />
                ))}
              </span>
              <b>{sk.review.rewardCount(done3)}</b>
              <span className="mx-small">{sk.review.rewardLeft(3 - done3)}</span>
            </div>
            <p className="mx-small">{sk.review.rewardNote}</p>
          </div>
          <div className="rv-foot">
            <Link className="mh-btn mh-btn-primary no-underline" href="/">
              {sk.review.home}
            </Link>
            <Link className="rv-textbtn" href={`/hotel/${hotel.slug}`}>
              {sk.review.toHotel(hotel.name)}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const n = i + 1
  const answered = step ? step.questions.some((q) => answers[q.key]) || ratings[step.category] !== undefined : true
  const nextLabel = screen === 'photos' ? sk.review.submit : step && !answered ? sk.review.nextUnanswered : sk.review.next

  return (
    <div className="rv">
      <div className="rv-bar">
        {i > 0 ? (
          <button className="rv-round" type="button" aria-label={sk.review.back} onClick={() => go(i - 1)}>
            <Icon name="sipkaVlavo" size={22} />
          </button>
        ) : (
          <Link className="rv-round" href={`/hotel/${hotel.slug}`} aria-label={sk.review.back}>
            <Icon name="sipkaVlavo" size={22} />
          </Link>
        )}
        <div className="rv-prog" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={n} aria-label={sk.review.stepLabel(n, total)}>
          <span className="rv-hand">{sk.review.step(n, total)}</span>
          <svg viewBox="0 0 40 64" width="30" height="48" aria-hidden="true">
            <rect className="rv-lath" x="13" y="0" width="14" height="64" rx="2" />
            <path className="rv-grain" d="M17 0c-1 20 1 40 0 64M23 0c1 18-1 44 0 64" />
            {Array.from({ length: total }, (_, k) => {
              const y = 60 - k * (56 / total)
              return <path key={k} className={cn('rv-tk', k + 1 === n && 'is-cur', k + 1 > n && 'is-off')} d={`M6 ${y}Q20 ${y - 1} 34 ${y}`} />
            })}
          </svg>
        </div>
      </div>

      <div className="rv-step" key={screen}>
        {screen === 'when' ? (
          <>
            <h1 className="mx-h1">{sk.review.whenTitle(hotel.name)}</h1>
            <div className="rv-chips" role="group" aria-label={sk.review.whenGroup}>
              {months.map((m) => (
                <FilterChip key={m.value} pressed={month === m.value} onClick={() => setMonth(m.value)}>
                  {m.label}
                </FilterChip>
              ))}
            </div>
            <p className="mx-small">{sk.review.whenHint}</p>
          </>
        ) : null}

        {screen === 'kids' ? (
          <>
            <h1 className="mx-h1">{sk.review.kidsTitle}</h1>
            {shownKids.map((a, k) => {
              const band = ageBandForAge(a)
              return (
                <div key={k} className="rv-kid">
                  <span className={`rv-kid-age mh-band-${sk.ageBands[band].token}`}>
                    <i />
                    {ageLabel(a)} <small>· {sk.ageBands[band].label}</small>
                  </span>
                  <div className="rv-stepper">
                    <button type="button" aria-label={`${sk.review.younger}: ${ageLabel(a)}`} disabled={a <= 0} onClick={() => setKidAge(k, -1)}>
                      <svg className="mh-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                        <path d="M6 12h12" />
                      </svg>
                    </button>
                    <button type="button" aria-label={`${sk.review.older}: ${ageLabel(a)}`} disabled={a >= 17} onClick={() => setKidAge(k, 1)}>
                      <Icon name="plus" size={20} />
                    </button>
                    <button
                      type="button"
                      aria-label={sk.review.removeKid}
                      onClick={() => {
                        setKidsTouched(true)
                        setKids(shownKids.filter((_, j) => j !== k))
                      }}
                    >
                      <Icon name="zavriet" size={18} />
                    </button>
                  </div>
                </div>
              )
            })}
            <Button
              variant="secondary"
              disabled={shownKids.length >= MAX_KIDS}
              onClick={() => {
                setKidsTouched(true)
                setKids([...shownKids, 6])
              }}
            >
              <Icon name="plus" size={18} />
              {sk.review.addKid}
            </Button>
            <p className="mx-small">{month && agesByMonth[month]?.length ? sk.review.kidsHint : sk.review.kidsHintEmpty}</p>
          </>
        ) : null}

        {step ? (
          <>
            <div className="rv-cathead">
              <span className="mh-cat-icon">
                <Icon name={CATEGORY_ICONS[step.category]} size={26} />
              </span>
              <div>
                <p className="mx-eyebrow">{sk.review.category(steps.indexOf(step) + 1)}</p>
                <h1 className="mx-h1" style={{ fontSize: 28, lineHeight: '34px' }}>
                  {sk.categories[step.category]}
                </h1>
              </div>
            </div>
            {step.questions.map((q) => (
              <div key={q.key} className="rv-q">
                <p className="rv-qt">{q.text}</p>
                <div className="rv-yn" role="group" aria-label={q.text}>
                  {(
                    [
                      ['yes', sk.review.yes],
                      ['no', sk.review.no],
                      ['unknown', sk.review.dontKnow],
                    ] as const
                  ).map(([v, label]) => (
                    <button key={v} className="rv-ynb" type="button" aria-pressed={answers[q.key] === v} onClick={() => toggle(q.key, v)}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="rv-q">
              <p className="rv-qt">{sk.review.rateLabel(sk.categories[step.category])}</p>
              <div className="rv-stars" role="group" aria-label={sk.review.rateLabel(sk.categories[step.category])}>
                {[1, 2, 3, 4, 5].map((s) => {
                  const v = ratings[step.category]
                  return (
                    <button
                      key={s}
                      className={cn('rv-star', v !== undefined && s <= v && 'is-on')}
                      type="button"
                      aria-label={sk.review.starAria(s)}
                      aria-pressed={v === s}
                      onClick={() => setRatings((r) => ({ ...r, [step.category]: r[step.category] === s ? undefined : s }))}
                    >
                      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                        <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" />
                      </svg>
                    </button>
                  )
                })}
              </div>
              <p className="mx-small">{sk.review.stars[ratings[step.category] ?? 0]}</p>
            </div>
          </>
        ) : null}

        {screen === 'text' ? (
          <>
            <h1 className="mx-h1">{sk.review.textTitle}</h1>
            <div>
              <label className="rv-label" htmlFor="rv-liked">
                {sk.review.likedLabel}
              </label>
              <textarea className="rv-ta" id="rv-liked" maxLength={2000} placeholder={sk.review.likedPlaceholder} value={liked} onChange={(e) => setLiked(e.target.value)} />
            </div>
            <div>
              <label className="rv-label" htmlFor="rv-notfor">
                {sk.review.notForLabel}
              </label>
              <textarea className="rv-ta" id="rv-notfor" maxLength={1000} style={{ minHeight: 84 }} placeholder={sk.review.notForPlaceholder} value={notFor} onChange={(e) => setNotFor(e.target.value)} />
            </div>
            <label className="rv-check">
              <input type="checkbox" checked={publishName} onChange={(e) => setPublishName(e.target.checked)} />
              <span>{sk.review.publishName(firstName)}</span>
            </label>
          </>
        ) : null}

        {screen === 'photos' ? (
          <>
            <h1 className="mx-h1">{sk.review.photosTitle}</h1>
            <p className="mx-body">{sk.review.photosLead}</p>
            {photos.length < MAX_PHOTOS ? (
              <label className="rv-drop">
                <svg className="mh-icon" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
                  <path d="M4 7h3l2-2.5h6L17 7h3v12H4Z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
                {uploading ? sk.review.photoUploading : sk.review.addPhotos}
                <span className="mx-small">{sk.review.photosHint(photos.length, MAX_PHOTOS)}</span>
                <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading} onChange={(e) => void addPhotos(e.target.files)} />
              </label>
            ) : null}
            {photoError ? (
              <p className="rv-err" role="alert">
                {sk.review.photoFailed}
              </p>
            ) : null}
            {photos.length ? (
              <div className="rv-photos">
                {photos.map((p, k) => (
                  <span key={p.path} className="rv-photo">
                    <Image src={p.url} alt={`Vaša fotka ${k + 1}`} fill sizes="120px" />
                    <button type="button" className="mh-glass mh-glass-strong" aria-label={sk.review.removePhoto} onClick={() => setPhotos((ps) => ps.filter((x) => x.path !== p.path))}>
                      <Icon name="zavriet" size={16} />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </>
        ) : null}

        {error ? (
          <p className="rv-err" role="alert">
            {error}
          </p>
        ) : null}

        <div className="rv-foot">
          <Button
            variant="primary"
            disabled={(screen === 'when' && !month) || pending || uploading}
            aria-busy={pending}
            onClick={() => (screen === 'photos' ? submit() : go(i + 1))}
          >
            {nextLabel}
          </Button>
          {screen === 'photos' && !photos.length ? (
            <button className="rv-textbtn" type="button" onClick={submit} disabled={pending}>
              {sk.review.skip}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
