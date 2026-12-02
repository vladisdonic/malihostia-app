'use client'

import { useEffect, useState } from 'react'
import { sk } from '@/copy/sk'
import { ageBandForAge } from '@/lib/domain/age'
import type { StayEstimate } from '@/lib/domain/pricing'
import { assumptionText, priceLineAmount, priceLineLabel } from '@/lib/format/price-lines'
import { ageWord, formatDate, formatDateRange, formatEur, nightsText } from '@/lib/format/sk'
import { cn } from '@/lib/utils/cn'
import { PaywallSheet } from '@/components/premium/PaywallSheet'
import { FilterChip } from '@/components/search/Chips'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useIsPremium } from '@/components/viewer/ViewerProvider'
import { useFamily } from './useFamily'

// Free users see the form but never a price: pricing rules are Premium-only
// in the database. Premium members get the estimate from the server
// (/api/hotels/[slug]/cena runs estimateStayPrice under RLS).

type Result = { key: string } & ({ state: 'error' } | { state: 'ready'; estimate: StayEstimate })

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function shortDate(iso: string): string {
  return formatDate(iso).replace(/\s*\d{4}$/, '')
}

export function PriceCalculator({ slug, returnTo, hasHalfBoard }: { slug: string; returnTo: string; hasHalfBoard: boolean }) {
  const family = useFamily()
  const premium = useIsPremium()
  const start = family.od ?? '2027-07-12'
  const options = family.od && family.do ? [{ od: family.od, do: family.do }] : [3, 5].map((n) => ({ od: start, do: addDays(start, n) }))
  const [dates, setDates] = useState(0)
  const [adults, setAdults] = useState(2)
  const [board, setBoard] = useState<'breakfast' | 'half'>('breakfast')
  const [paywall, setPaywall] = useState(false)
  const [latest, setLatest] = useState<Result | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [justUnlocked, setJustUnlocked] = useState(false)

  const nights = (d: { od: string; do: string }) => Math.round((Date.parse(d.do) - Date.parse(d.od)) / 86_400_000)
  const stay = options[Math.min(dates, options.length - 1)]
  const ages = family.agesOn(stay.od)
  const agesKey = ages.join(',')
  const requestKey = [stay.od, stay.do, adults, board, agesKey, attempt].join('|')
  // A result for other inputs is stale: show "loading" until the new one lands.
  const result: Result | { state: 'loading' } = latest?.key === requestKey ? latest : { state: 'loading' }

  useEffect(() => {
    if (!premium) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/hotels/${encodeURIComponent(slug)}/cena`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            checkIn: stay.od,
            checkOut: stay.do,
            adults,
            childrenAges: agesKey ? agesKey.split(',').map(Number) : [],
            board,
          }),
          signal: controller.signal,
        })
        if (!res.ok) throw new Error(String(res.status))
        const data = (await res.json()) as { estimate: StayEstimate }
        setLatest({ key: requestKey, state: 'ready', estimate: data.estimate })
      } catch {
        if (!controller.signal.aborted) setLatest({ key: requestKey, state: 'error' })
      }
    }, 150)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [premium, slug, stay.od, stay.do, adults, board, agesKey, requestKey])

  const estimate = result.state === 'ready' ? result.estimate : null

  return (
    <section className="det-sec" aria-labelledby="det-calc">
      <div className="flex flex-col gap-1.5">
        <h2 id="det-calc" className="mx-h2">
          {sk.detail.calcTitle}
        </h2>
        <p className="mx-small">{sk.detail.calcLead}</p>
      </div>
      <div className={cn('mx-card', justUnlocked && 'pm-unlocked')} style={{ gap: 18 }}>
        <fieldset className="det-field">
          <legend className="det-k mb-2">{sk.detail.calcDates}</legend>
          <div className="det-chips">
            {options.map((o, i) => (
              <FilterChip key={o.do} pressed={dates === i} onClick={() => setDates(i)}>
                {formatDateRange(o.od, o.do)} · {nightsText(nights(o))}
              </FilterChip>
            ))}
          </div>
        </fieldset>
        <div className="det-field">
          <p className="det-k">{sk.detail.calcAdults}</p>
          <div className="det-stepper">
            <button type="button" aria-label={sk.detail.fewerAdults} disabled={adults <= 1} onClick={() => setAdults((a) => a - 1)}>
              <svg className="mh-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M5 12h14" />
              </svg>
            </button>
            <output aria-live="polite">{sk.detail.adults(adults)}</output>
            <button type="button" aria-label={sk.detail.moreAdults} disabled={adults >= 4} onClick={() => setAdults((a) => a + 1)}>
              <Icon name="plus" size={20} />
            </button>
          </div>
        </div>
        <div className="det-field">
          <p className="det-k">{sk.detail.calcKids}</p>
          {ages.length ? (
            <div className="det-chips">
              {ages.map((age, i) => (
                <span key={`${age}-${i}`} className={`det-kid mh-band-${sk.ageBands[ageBandForAge(age)].token}`}>
                  <i aria-hidden="true" />
                  {age} {ageWord(age)} <small>· {age < 3 ? sk.detail.bed.cot : sk.detail.bed.extra}</small>
                </span>
              ))}
            </div>
          ) : (
            <p className="det-hint">{sk.detail.calcNoKids}</p>
          )}
        </div>
        <fieldset className="det-field">
          <legend className="det-k mb-2">{sk.detail.calcBoard}</legend>
          <div className="det-chips">
            <FilterChip pressed={board === 'breakfast'} onClick={() => setBoard('breakfast')}>
              {sk.detail.boardOptions.breakfast}
            </FilterChip>
            {hasHalfBoard ? (
              <FilterChip pressed={board === 'half'} onClick={() => setBoard('half')}>
                {sk.detail.boardOptions.half}
              </FilterChip>
            ) : null}
          </div>
        </fieldset>

        {premium ? (
          <div className="flex flex-col gap-3" aria-live="polite" data-testid="calc-result">
            {result.state === 'loading' ? <p className="det-hint">{sk.detail.calcLoading}</p> : null}
            {result.state === 'error' ? (
              <div className="flex flex-col gap-2" role="alert">
                <p className="mx-small text-ink">{sk.detail.calcError}</p>
                <Button variant="secondary" size="sm" className="w-fit" onClick={() => setAttempt((a) => a + 1)}>
                  {sk.detail.calcRetry}
                </Button>
              </div>
            ) : null}
            {estimate?.status === 'unavailable' ? (
              <p className="mx-small text-ink">
                {estimate.reason === 'min_nights'
                  ? sk.detail.calcUnavailable.min_nights(nightsText(estimate.minNights))
                  : sk.detail.calcUnavailable[estimate.reason]}
              </p>
            ) : null}
            {estimate?.status === 'ok' ? (
              <>
                <div className="det-total">
                  <span className="det-total-k">{sk.detail.calcTotal}</span>
                  <span className="det-total-v">{formatEur(estimate.total)}</span>
                </div>
                <ul className="det-breakdown" aria-label={sk.detail.calcBreakdown}>
                  {estimate.lines.map((l, i) => (
                    <li key={i}>
                      <span>{priceLineLabel(l)}</span>
                      <span>{priceLineAmount(l)}</span>
                    </li>
                  ))}
                </ul>
                {estimate.assumptions.map((a, i) => {
                  const text = assumptionText(a)
                  return text ? (
                    <p key={i} className={cn('det-hint', a.code === 'nights_outside_seasons' && 'text-ink')}>
                      {text}
                    </p>
                  ) : null
                })}
                <p className="det-hint">{sk.detail.calcHint(estimate.checkedAt ? shortDate(estimate.checkedAt) : null)}</p>
              </>
            ) : null}
          </div>
        ) : (
          <>
            <div className="det-total">
              <span className="det-total-k">{sk.detail.calcTotal}</span>
              <span className="det-blur" role="img" aria-label={sk.detail.calcLocked}>
                <Icon name="zamok" size={20} />
                <i style={{ width: 58 }} />
                <i style={{ width: 22 }} />
              </span>
            </div>
            <div className="det-lockcta">
              <p className="mx-small text-ink">{sk.detail.calcLockText}</p>
              <Button variant="premium" onClick={() => setPaywall(true)}>
                {sk.detail.calcUnlock}
              </Button>
            </div>
          </>
        )}
      </div>
      <PaywallSheet
        open={paywall}
        onOpenChange={setPaywall}
        title={sk.detail.calcPayTitle}
        body={sk.detail.calcPayBody}
        returnTo={returnTo}
        context="calc"
        onUnlocked={() => setJustUnlocked(true)}
      />
    </section>
  )
}
