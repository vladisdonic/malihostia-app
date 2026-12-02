'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { sk } from '@/copy/sk'
import { saveFamily } from '@/app/(auth)/ucet/onboarding/actions'
import { ageBandForAge, familyBands } from '@/lib/domain/age'
import { ageWord } from '@/lib/format/sk'
import { FilterChip } from '@/components/search/Chips'
import { Zarubna } from '@/components/score/Zarubna'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'

interface Kid {
  y: number
  m: number
}

type Step = 1 | 2 | 3 | 'done'

function monthsOld(k: Kid, now: { y: number; m: number }): number {
  return (now.y - k.y) * 12 + (now.m - k.m)
}

function ageText(months: number): string {
  if (months < 12) return sk.onboarding.ageMonths(months)
  const years = Math.floor(months / 12)
  return `${years} ${ageWord(years)}`
}

const CHEVRON = (
  <svg className="mh-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
)

export function Onboarding({
  initialKids,
  initialCity,
  next,
}: {
  initialKids: Kid[]
  initialCity: string | null
  next: string
}) {
  const d = new Date()
  const now = { y: d.getFullYear(), m: d.getMonth() + 1 }
  const [step, setStep] = useState<Step>(1)
  const [kids, setKids] = useState<Kid[]>(initialKids.length ? initialKids : [{ y: now.y - 1, m: now.m }])
  const [city, setCity] = useState(initialCity ?? '')
  const [error, setError] = useState(false)
  const [pending, startTransition] = useTransition()

  const setCount = (n: number) =>
    setKids((k) => (n > k.length ? [...k, ...Array.from({ length: n - k.length }, () => ({ y: now.y - 3, m: now.m }))] : k.slice(0, n)))
  const invalid = kids.some((k) => monthsOld(k, now) < 0)
  const ages = kids.map((k) => Math.max(0, Math.floor(monthsOld(k, now) / 12)))
  const bands = familyBands(ages)
  const years = Array.from({ length: 19 }, (_, i) => now.y - i)

  const finish = (withCity: boolean) => {
    setError(false)
    startTransition(async () => {
      const res = await saveFamily({
        children: kids.map((k) => ({ birthYear: k.y, birthMonth: k.m })),
        homeCity: withCity ? city : null,
      })
      if (res.ok) setStep('done')
      else setError(true)
    })
  }

  if (step === 'done') {
    return (
      <div className="auth-screen">
        <Zarubna
          scores={{}}
          mode="family"
          active={bands}
          animate
          className="max-w-[300px]"
          label="vaša rodina"
        />
        <div className="flex flex-col gap-2.5">
          <h1 className="mx-h1">{sk.onboarding.doneTitle}</h1>
          <p className="mx-body">
            {bands.length
              ? sk.onboarding.doneText(bands.map((b) => sk.ageBands[b].label).join(' a '), city.trim() || null)
              : sk.onboarding.doneNoKids}
          </p>
          <div className="auth-mine">
            {ages.map((a, i) => (
              <span key={i} className={`det-kid mh-band-${sk.ageBands[ageBandForAge(a)].token}`}>
                <i aria-hidden="true" />
                {ageText(monthsOld(kids[i], now))} · {sk.ageBands[ageBandForAge(a)].label}
              </span>
            ))}
          </div>
        </div>
        <div className="auth-foot">
          <Link className="mh-btn mh-btn-primary no-underline" href={next}>
            {next === '/' ? sk.onboarding.home : sk.onboarding.continue}
          </Link>
          <button className="auth-textbtn" type="button" onClick={() => setStep(1)}>
            {sk.onboarding.edit}
          </button>
        </div>
      </div>
    )
  }

  const n = step
  return (
    <div className="auth-screen">
      <div className="auth-bar" style={{ padding: 0 }}>
        {n > 1 ? (
          <button className="auth-round" type="button" aria-label={sk.auth.back} onClick={() => setStep((n - 1) as Step)}>
            <Icon name="sipkaVlavo" size={22} />
          </button>
        ) : (
          <span />
        )}
        <div className="auth-prog" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={n} aria-label={sk.onboarding.stepLabel(n)}>
          <span className="mx-hand">{sk.onboarding.step(n)}</span>
          <svg viewBox="0 0 44 64" width="33" height="48" aria-hidden="true">
            <rect fill="var(--zarubna)" x="14" y="0" width="16" height="64" rx="2" />
            {[1, 2, 3].map((t) => (
              <path
                key={t}
                d={`M4 ${64 - t * 16}Q22 ${62 - t * 16} 40 ${64 - t * 16}`}
                fill="none"
                stroke={t <= n ? 'var(--marhula)' : 'var(--line)'}
                strokeWidth="4"
                strokeLinecap="round"
              />
            ))}
          </svg>
        </div>
      </div>

      {n === 1 ? (
        <>
          <h1 className="mx-h1">{sk.onboarding.countTitle}</h1>
          <div className="auth-stepper">
            <button type="button" aria-label={sk.onboarding.fewer} disabled={kids.length <= 0} onClick={() => setCount(kids.length - 1)}>
              <svg className="mh-icon" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
                <path d="M5 12h14" />
              </svg>
            </button>
            <output className="auth-count" aria-live="polite">
              {kids.length}
            </output>
            <button type="button" aria-label={sk.onboarding.more} disabled={kids.length >= 8} onClick={() => setCount(kids.length + 1)}>
              <Icon name="plus" size={28} />
            </button>
          </div>
          <p className="mx-small">{sk.onboarding.countHint}</p>
        </>
      ) : null}

      {n === 2 ? (
        <>
          <h1 className="mx-h1">{sk.onboarding.birthTitle}</h1>
          <div className="auth-note">
            <Icon name="stit" size={20} />
            <span>{sk.onboarding.birthNote}</span>
          </div>
          {kids.map((k, i) => {
            const months = monthsOld(k, now)
            const title = sk.onboarding.child(i + 1)
            return (
              <fieldset key={i} className="auth-kid">
                <div className="auth-kid-head">
                  <legend className="mx-h3">{title}</legend>
                  {months >= 0 ? (
                    <span className={`auth-kid-age mh-band-${sk.ageBands[ageBandForAge(Math.floor(months / 12))].token}`}>
                      <i aria-hidden="true" />
                      {ageText(months)}
                    </span>
                  ) : null}
                </div>
                <div className="auth-selrow">
                  <label className="auth-selwrap">
                    <span className="sr-only">
                      {title}, {sk.onboarding.month}
                    </span>
                    <select
                      className="auth-select"
                      value={k.m}
                      onChange={(e) => setKids(kids.map((x, j) => (j === i ? { ...x, m: Number(e.target.value) } : x)))}
                    >
                      {sk.onboarding.months.map((name, mi) => (
                        <option key={name} value={mi + 1}>
                          {name}
                        </option>
                      ))}
                    </select>
                    {CHEVRON}
                  </label>
                  <label className="auth-selwrap">
                    <span className="sr-only">
                      {title}, {sk.onboarding.year}
                    </span>
                    <select
                      className="auth-select"
                      value={k.y}
                      onChange={(e) => setKids(kids.map((x, j) => (j === i ? { ...x, y: Number(e.target.value) } : x)))}
                    >
                      {years.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                    {CHEVRON}
                  </label>
                </div>
                {months < 0 ? (
                  <p className="auth-err" role="alert">
                    {sk.onboarding.future}
                  </p>
                ) : null}
              </fieldset>
            )
          })}
        </>
      ) : null}

      {n === 3 ? (
        <>
          <div className="flex flex-col gap-2">
            <h1 className="mx-h1">{sk.onboarding.cityTitle}</h1>
            <p className="mx-body">{sk.onboarding.cityLead}</p>
          </div>
          <div className="sc-chips" role="group" aria-label={sk.onboarding.cityGroup}>
            {sk.onboarding.cities.map((c) => (
              <FilterChip key={c} pressed={city === c} onClick={() => setCity(city === c ? '' : c)}>
                {c}
              </FilterChip>
            ))}
          </div>
          <div>
            <label className="auth-label" htmlFor="onb-city">
              {sk.onboarding.cityOther}
            </label>
            <input
              className="auth-input"
              id="onb-city"
              type="text"
              autoComplete="address-level2"
              maxLength={120}
              placeholder={sk.onboarding.cityPlaceholder}
              value={(sk.onboarding.cities as readonly string[]).includes(city) ? '' : city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
        </>
      ) : null}

      {error ? (
        <p className="auth-err" role="alert">
          {sk.onboarding.saveFailed}
        </p>
      ) : null}

      <div className="auth-foot">
        <Button
          variant="primary"
          disabled={pending || (n === 2 && invalid)}
          onClick={() => {
            if (n === 1) setStep(kids.length ? 2 : 3)
            else if (n === 2) setStep(3)
            else finish(true)
          }}
        >
          {n === 3 ? sk.onboarding.finish : sk.onboarding.next}
        </Button>
        {n === 3 ? (
          <button className="auth-textbtn" type="button" disabled={pending} onClick={() => finish(false)}>
            {sk.onboarding.skip}
          </button>
        ) : null}
      </div>
    </div>
  )
}
