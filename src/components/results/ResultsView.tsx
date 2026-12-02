'use client'

import { useMemo, useState } from 'react'
import { sk } from '@/copy/sk'
import type { HotelSummary } from '@/lib/catalog/queries'
import { hotelPlace, hotelScene, mapPosition, toScoresView } from '@/lib/catalog/view'
import { ageBandForAge } from '@/lib/domain/age'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { ageWord, hotelCount } from '@/lib/format/sk'
import { activeBands, applySearch } from '@/lib/search/filter'
import { FILTERS, SORTS, searchToQuery, type SearchState, type Sort } from '@/lib/search/params'
import { HotelCard } from '@/components/hotel/HotelCard'
import { PaywallSheet, type PaywallContext } from '@/components/premium/PaywallSheet'
import { AgeChip, FilterChip } from '@/components/search/Chips'
import { SearchCapsule } from '@/components/search/SearchCapsule'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Sheet, SheetTitle } from '@/components/ui/Sheet'
import { SaveToList } from '@/components/lists/SaveToList'
import { track } from '@/lib/analytics/track'
import { ResultsMap, type MapFocus, type MapPin } from './ResultsMap'

export interface ResultsViewProps {
  hotels: HotelSummary[]
  regions: { slug: string; name: string; bounds: { north: number; south: number; east: number; west: number } | null }[]
  initial: SearchState
  isPremium: boolean
}

const COUNTRY: MapFocus = { cx: 311, cy: 154, w: 580, h: 270 }

function focusFor(bounds: ResultsViewProps['regions'][number]['bounds']): MapFocus {
  if (!bounds) return COUNTRY
  const a = mapPosition(bounds.north, bounds.west)
  const b = mapPosition(bounds.south, bounds.east)
  const x1 = (a.left / 100) * 600
  const x2 = (b.left / 100) * 600
  const y1 = (a.top / 100) * 300
  const y2 = (b.top / 100) * 300
  return { cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, w: Math.max(80, x2 - x1), h: Math.max(60, y2 - y1) }
}

export function ResultsView({ hotels, regions, initial, isPremium }: ResultsViewProps) {
  const [filters, setFilters] = useState<string[]>(initial.f)
  const [lastFilter, setLastFilter] = useState<string | null>(initial.f.at(-1) ?? null)
  const [sort, setSort] = useState<Sort>(initial.zoradit)
  const [view, setView] = useState(initial.pohlad)
  const kidsBands = useMemo(() => {
    const seen = new Set<AgeBand>()
    return initial.deti
      .map((age) => ({ age, band: ageBandForAge(age) }))
      .filter((k) => (seen.has(k.band) ? false : (seen.add(k.band), true)))
  }, [initial.deti])
  const [band, setBand] = useState<AgeBand>(activeBands(initial.deti)[0])
  const [compare, setCompare] = useState<string[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [paywall, setPaywall] = useState<{ title: string; body: string; context: PaywallContext } | null>(null)

  const results = useMemo(
    () =>
      applySearch(hotels, {
        region: initial.region,
        filters,
        sort,
        ages: initial.deti,
        allowPremiumFilters: isPremium,
      }),
    [hotels, initial.region, initial.deti, filters, sort, isPremium],
  )

  // Keep the URL shareable without a server round trip.
  const sync = (next: Partial<SearchState>) => {
    const query = searchToQuery({ ...initial, f: filters, zoradit: sort, pohlad: view, ...next })
    window.history.replaceState(null, '', `/hladat${query}`)
  }

  const toggleFilter = (id: string) => {
    const def = FILTERS.find((f) => f.id === id)!
    if (def.premium && !isPremium) {
      setFiltersOpen(false)
      setPaywall({ title: sk.paywall.filterTitle(def.label), body: sk.paywall.filterBody, context: 'filter' })
      return
    }
    const next = filters.includes(id) ? filters.filter((f) => f !== id) : [...filters, id]
    setFilters(next)
    setLastFilter(next.includes(id) ? id : (next.at(-1) ?? null))
    if (next.includes(id)) track('filter_apply', { filter: id })
    sync({ f: next })
  }

  const clearFilters = () => {
    setFilters([])
    setLastFilter(null)
    sync({ f: [] })
  }

  const toggleView = () => {
    const next = view === 'mapa' ? 'zoznam' : 'mapa'
    setView(next)
    sync({ pohlad: next })
  }

  const toggleCompare = (slug: string) =>
    setCompare((c) => (c.includes(slug) ? c.filter((s) => s !== slug) : c.length < 4 ? [...c, slug] : c))

  const regionName = regions.find((r) => r.slug === initial.region)?.name ?? sk.search.anywhere
  const focus = focusFor(regions.find((r) => r.slug === initial.region)?.bounds ?? null)
  const freeFilters = FILTERS.filter((f) => !f.premium)
  const premiumFilters = FILTERS.filter((f) => f.premium)
  const lastLabel = FILTERS.find((f) => f.id === lastFilter)?.label ?? ''
  const bandChoices = kidsBands.length ? kidsBands : AGE_BANDS.map((b) => ({ age: null, band: b }))
  const returnTo = `/hladat${searchToQuery({ ...initial, f: filters, zoradit: sort })}`

  const pins: MapPin[] = results
    .filter((h) => h.lat !== null && h.lng !== null)
    .map((h) => {
      const pos = mapPosition(h.lat!, h.lng!)
      return {
        slug: h.slug,
        name: h.name,
        place: hotelPlace(h),
        x: (pos.left / 100) * 600,
        y: (pos.top / 100) * 300,
        score: h.scores[band].score,
        capped: h.scores[band].cappedBy.length > 0,
        priceFrom: h.priceFrom,
        scene: hotelScene(h),
      }
    })

  const chip = (f: (typeof FILTERS)[number]) => {
    const on = filters.includes(f.id)
    const locked = f.premium && !isPremium
    return (
      <FilterChip key={f.id} pressed={on} locked={locked} onClick={() => toggleFilter(f.id)}>
        {on ? <Icon name="check" size={16} /> : null}
        {f.label}
      </FilterChip>
    )
  }

  return (
    <div className="res">
      <SearchCapsule
        className="res-search"
        variant="summary"
        regions={regions.map((r) => ({ slug: r.slug, name: r.name }))}
        initial={initial}
        keep={{ f: filters, zoradit: sort }}
        strong
      />

      <div className="res-head">
        <h1 className="mx-h2">{hotelCount(results.length)}</h1>
        <p className="mx-small">{regionName}</p>
      </div>

      <div className="res-chiprow" role="group" aria-label={sk.results.filters}>
        <button type="button" className="mh-chip mh-chip-all" onClick={() => setFiltersOpen(true)}>
          <Icon name="filtre" size={18} />
          {sk.results.allFilters}
          {filters.length ? <span className="mh-chip-count">{filters.length}</span> : null}
        </button>
        {freeFilters.map(chip)}
        {premiumFilters.slice(0, 1).map(chip)}
      </div>

      <div className="res-toolrow">
        <div className="res-for" role="group" aria-label={sk.results.scoreFor}>
          {bandChoices.map((k) => (
            <AgeChip key={k.band} band={k.band} pressed={band === k.band} onClick={() => setBand(k.band)}>
              {k.age !== null ? `${k.age} ${ageWord(k.age)} · ${sk.ageBands[k.band].label}` : sk.ageBands[k.band].label}
            </AgeChip>
          ))}
        </div>
        <label className="res-selwrap">
          <span className="sr-only desktop:not-sr-only">{sk.results.sortLabel}</span>
          <select
            className="res-select"
            value={sort}
            onChange={(e) => {
              const next = e.target.value as Sort
              setSort(next)
              sync({ zoradit: next })
            }}
          >
            {SORTS.map((s) => (
              <option key={s} value={s}>
                {sk.results.sort[s]}
              </option>
            ))}
          </select>
          <svg className="mh-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </label>
      </div>

      {results.length === 0 ? (
        <div className="res-empty" role="status">
          <svg viewBox="0 0 180 110" width="180" height="110" aria-hidden="true">
            <path className="res-ill mx-pencil" d="M10 86C50 80 130 80 170 86" />
            <path className="res-ill" d="M22 96C60 92 120 92 158 96" />
            <g transform="translate(58 24) scale(2.4)">
              <circle className="res-ill" cx="8.6" cy="7.4" r="3.1" />
              <path className="res-ill" d="M5.6 8.1 3.3 8.8l2.4.9" />
              <path className="res-ill" d="M11.4 10.1c.5 1.1 1.3 2 2.3 2.5 1.5.7 3.4.6 4.9-.2 1-.5 1.9.4 1.9 1.9 0 3.6-3.6 5.7-8.5 5.7S4 17.9 4 14.7c0-1.3.6-2.4 1.6-3.1" />
            </g>
            <path className="res-ill-accent" d="M132 30c6-4 12-4 18 0" />
          </svg>
          <h2 className="mx-h3">{sk.results.emptyTitle}</h2>
          {lastLabel ? <p className="mx-body">{sk.results.emptyBody(lastLabel)}</p> : null}
          <div className="flex flex-wrap gap-2">
            {lastFilter ? (
              <Button variant="secondary" onClick={() => toggleFilter(lastFilter)}>
                {sk.results.dropFilter(lastLabel)}
              </Button>
            ) : null}
            <Button variant="ghost" onClick={clearFilters}>
              {sk.results.clearFilters}
            </Button>
          </div>
        </div>
      ) : (
        <div className="res-list">
          {results.map((h) => {
            const low = AGE_BANDS.every((b) => h.scores[b].score === null)
            return (
              <HotelCard
                key={h.slug}
                id={`hotel-${h.slug}`}
                href={`/hotel/${h.slug}`}
                name={h.name}
                place={hotelPlace(h)}
                priceFrom={h.priceFrom}
                scores={toScoresView(h.scores)}
                band={band}
                pros={low ? [] : h.highlights}
                warning={h.warning}
                scene={hotelScene(h)}
                photos={h.photos}
                gallery
                saveSlot={<SaveToList hotelSlug={h.slug} hotelName={h.name} place={h.city} className="mh-iconbtn mh-glass" />}
                lowDataNote={low ? sk.results.lowData : undefined}
                selected={selected === h.slug}
                compareSlot={
                  <label className="mh-compare">
                    <input type="checkbox" checked={compare.includes(h.slug)} onChange={() => toggleCompare(h.slug)} />{' '}
                    {sk.card.compare}
                  </label>
                }
              />
            )
          })}
        </div>
      )}

      {view === 'mapa' ? (
        <ResultsMap
          pins={pins}
          focus={focus}
          band={band}
          selected={selected}
          onSelect={(slug) => {
            setSelected(slug)
            document.getElementById(`hotel-${slug}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
          }}
          topSlot={
            <SearchCapsule
              variant="summary"
              regions={regions.map((r) => ({ slug: r.slug, name: r.name }))}
              initial={initial}
              keep={{ f: filters, zoradit: sort, pohlad: 'mapa' }}
              strong
            />
          }
        />
      ) : (
        <div className="hidden desktop:block">
          <ResultsMap pins={pins} focus={focus} band={band} selected={selected} onSelect={(slug) => {
            setSelected(slug)
            document.getElementById(`hotel-${slug}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
          }} />
        </div>
      )}

      {compare.length ? (
        <div className="res-cmpbar mh-glass">
          <p>{sk.results.compareCount(hotelCount(compare.length))}</p>
          <button className="res-round desktop:hidden" type="button" aria-label={view === 'mapa' ? sk.results.list : sk.results.map} onClick={toggleView}>
            <Icon name={view === 'mapa' ? 'zoznam' : 'mapa'} size={22} />
          </button>
          {isPremium ? (
            <ButtonLink variant="primary" href={`/porovnanie?h=${compare.join(',')}${searchToQuery({ deti: initial.deti, od: initial.od, do: initial.do }).replace('?', '&')}`}>
              {sk.results.compare(compare.length)}
            </ButtonLink>
          ) : (
            <Button
              variant="primary"
              disabled={compare.length < 2}
              onClick={() => setPaywall({ title: sk.paywall.compareTitle, body: sk.paywall.compareBody, context: 'compare' })}
            >
              {sk.results.compare(compare.length)}
            </Button>
          )}
        </div>
      ) : (
        <button className="res-float mh-glass" type="button" onClick={toggleView}>
          <Icon name={view === 'mapa' ? 'zoznam' : 'mapa'} size={20} />
          {view === 'mapa' ? sk.results.list : sk.results.map}
        </button>
      )}

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen} title={sk.results.allFilters}>
        <div className="ui-sheet-head">
          <SheetTitle className="mx-h3">{sk.results.allFilters}</SheetTitle>
          <Button variant="ghost" onClick={clearFilters}>
            {sk.results.clearAll}
          </Button>
        </div>
        <fieldset className="sc-field">
          <legend className="mh-search-k mb-2">{sk.results.basic}</legend>
          <div className="sc-chips">{freeFilters.map(chip)}</div>
        </fieldset>
        <fieldset className="sc-field">
          <legend className="mh-search-k mb-2">{sk.results.advanced}</legend>
          <div className="sc-chips">{premiumFilters.map(chip)}</div>
        </fieldset>
        <Button variant="primary" className="w-full" onClick={() => setFiltersOpen(false)}>
          {sk.results.showCount(hotelCount(results.length))}
        </Button>
      </Sheet>

      <PaywallSheet
        open={paywall !== null}
        onOpenChange={(open) => !open && setPaywall(null)}
        title={paywall?.title ?? ''}
        body={paywall?.body ?? ''}
        returnTo={returnTo}
        context={paywall?.context ?? 'page'}
      />
    </div>
  )
}
