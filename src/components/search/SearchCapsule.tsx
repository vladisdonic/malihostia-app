'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { sk } from '@/copy/sk'
import { track } from '@/lib/analytics/track'
import { ageBandForAge } from '@/lib/domain/age'
import { ageWord, formatDateRange, kidsText } from '@/lib/format/sk'
import { searchToQuery, type SearchState } from '@/lib/search/params'
import { cn } from '@/lib/utils/cn'
import { AddChildChip, AgeChip, FilterChip } from './Chips'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'

export interface SearchCapsuleProps {
  regions: { slug: string; name: string }[]
  initial: Pick<SearchState, 'region' | 'od' | 'do' | 'deti'>
  /** Keeps other params (filters, sort, view) when searching from results. */
  keep?: Partial<SearchState>
  strong?: boolean
  /** "summary": back link + one-line summary (results page on mobile). */
  variant?: 'full' | 'summary'
  className?: string
}

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Friday–Sunday of the coming weekend (or this one if today is Fri/Sat). */
function nextWeekend(today = new Date()): { od: string; do: string } {
  const d = new Date(today)
  const day = d.getDay() // 0 Sun … 6 Sat
  const toFriday = day === 6 ? -1 : (5 - day + 7) % 7
  d.setDate(d.getDate() + toFriday)
  const end = new Date(d)
  end.setDate(d.getDate() + 2)
  return { od: isoDate(d), do: isoDate(end) }
}

export function SearchCapsule({ regions, initial, keep, strong, variant = 'full', className }: SearchCapsuleProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [region, setRegion] = useState(initial.region)
  const [od, setOd] = useState(initial.od)
  const [dateTo, setDateTo] = useState(initial.do)
  const [kids, setKids] = useState<number[]>(initial.deti)
  const [pickingAge, setPickingAge] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  const regionName = regions.find((r) => r.slug === region)?.name ?? sk.search.anywhere
  const whenText = od && dateTo ? formatDateRange(od, dateTo) : sk.search.anytime
  const whoText = kidsText(kids)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  const submit = () => {
    const query = searchToQuery({ ...keep, region, od, do: dateTo, deti: kids })
    setOpen(false)
    track('search', { region: region ?? null, kids: kids.length, dates: !!od })
    router.push(`/hladat${query}`)
  }

  const weekend = nextWeekend()
  const isWeekend = od === weekend.od && dateTo === weekend.do

  return (
    <div
      ref={rootRef}
      className={cn('sc mh-glass', strong && 'mh-glass-strong', open && 'is-open', className)}
      role="search"
    >
      {variant === 'summary' ? (
        <div className="sc-bar sc-bar-summary">
          <Link className="sc-round" href="/" aria-label="Späť na Domov">
            <Icon name="sipkaVlavo" size={22} />
          </Link>
          <button className="sc-sum" type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={panelId}>
            <b>{regionName}</b>
            <span>
              {whenText} · {whoText}
            </span>
          </button>
          <button className="mh-search-go sc-go" type="button" aria-label="Upraviť hľadanie" onClick={() => setOpen((v) => !v)}>
            <Icon name="hladat" size={20} />
          </button>
        </div>
      ) : (
      <div className="sc-bar">
        <button className="mh-search-seg" type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls={panelId}>
          <span className="mh-search-k">{sk.search.where}</span>
          <span className="mh-search-v">{regionName}</span>
        </button>
        <button className="mh-search-seg" type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls={panelId}>
          <span className="mh-search-k">{sk.search.when}</span>
          <span className="mh-search-v">{whenText}</span>
        </button>
        <button className="mh-search-seg" type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls={panelId}>
          <span className="mh-search-k">
            <span className="desktop:hidden">{sk.search.who}</span>
            <span className="hidden desktop:inline">{sk.search.whoDesktop}</span>
          </span>
          <span className="mh-search-v">{whoText}</span>
        </button>
        <button className="mh-search-go sc-go" type="button" aria-label={sk.search.go} onClick={open ? submit : () => setOpen(true)}>
          <Icon name="hladat" size={20} />
          <span className="sc-go-label">{sk.search.go}</span>
        </button>
      </div>
      )}

      <div className="sc-panel" id={panelId} inert={!open}>
        <div className="sc-panel-in">
          <div className="sc-panel-body">
            <fieldset className="sc-field">
              <legend className="mh-search-k mb-2">{sk.search.where}</legend>
              <div className="sc-chips">
                {regions.map((r) => (
                  <FilterChip key={r.slug} pressed={region === r.slug} onClick={() => setRegion(r.slug)}>
                    {r.name}
                  </FilterChip>
                ))}
                <FilterChip pressed={!region} onClick={() => setRegion(undefined)}>
                  {sk.search.anywhere}
                </FilterChip>
              </div>
            </fieldset>

            <fieldset className="sc-field">
              <legend className="mh-search-k mb-2">{sk.search.when}</legend>
              <div className="sc-chips">
                <FilterChip
                  pressed={isWeekend}
                  onClick={() => {
                    setOd(weekend.od)
                    setDateTo(weekend.do)
                  }}
                >
                  {sk.search.nextWeekend}
                </FilterChip>
                <FilterChip
                  pressed={!od && !dateTo}
                  onClick={() => {
                    setOd(undefined)
                    setDateTo(undefined)
                  }}
                >
                  {sk.search.anytime}
                </FilterChip>
              </div>
              <div className="sc-dates">
                <label className="sc-date">
                  {sk.search.from}
                  <input type="date" value={od ?? ''} onChange={(e) => setOd(e.target.value || undefined)} />
                </label>
                <label className="sc-date">
                  {sk.search.to}
                  <input type="date" value={dateTo ?? ''} min={od} onChange={(e) => setDateTo(e.target.value || undefined)} />
                </label>
              </div>
            </fieldset>

            <fieldset className="sc-field sc-field-wide">
              <legend className="mh-search-k mb-2">{sk.search.whoField}</legend>
              <div className="sc-chips">
                {kids.map((age, i) => {
                  const band = ageBandForAge(age)
                  const label = `${age} ${ageWord(age)}`
                  return (
                    <AgeChip
                      key={`${age}-${i}`}
                      band={band}
                      pressed
                      aria-label={sk.search.removeKid(label)}
                      hint={sk.ageBands[band].label}
                      onClick={() => setKids(kids.filter((_, j) => j !== i))}
                    >
                      {label}
                      <span className="sc-x" aria-hidden="true">
                        <Icon name="plus" size={16} />
                      </span>
                    </AgeChip>
                  )
                })}
                {kids.length < 8 ? <AddChildChip onClick={() => setPickingAge((v) => !v)} aria-expanded={pickingAge} /> : null}
              </div>
              {pickingAge ? (
                <div role="group" aria-label={sk.search.pickAge} className="flex flex-col gap-2">
                  <p className="sc-hint">{sk.search.pickAge}</p>
                  <div className="sc-ages">
                    {Array.from({ length: 18 }, (_, age) => (
                      <button
                        key={age}
                        type="button"
                        onClick={() => {
                          setKids([...kids, age])
                          setPickingAge(false)
                        }}
                      >
                        {age}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              <p className="sc-hint">
                <span className="desktop:hidden">{sk.search.kidsHint}</span>
                <span className="hidden desktop:inline">{sk.search.kidsHintDesktop}</span>
              </p>
            </fieldset>

            <div className="sc-actions">
              <Button variant="ghost" onClick={() => setOpen(false)}>
                {sk.search.close}
              </Button>
              <Button variant="primary" onClick={submit}>
                <Icon name="hladat" size={20} />
                {sk.search.submit}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
