'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { sk } from '@/copy/sk'
import type { CompareSection } from '@/lib/compare/table'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { formatEur, hotelCount } from '@/lib/format/sk'
import { searchToQuery } from '@/lib/search/params'
import { cn } from '@/lib/utils/cn'
import { Scene } from '@/components/media/Scene'
import { PaywallSheet } from '@/components/premium/PaywallSheet'
import { BandBars } from '@/components/score/ZarubnaBadge'
import { Button } from '@/components/ui/Button'
import { CATEGORY_ICONS, Icon } from '@/components/ui/Icon'
import { Sheet, SheetTitle } from '@/components/ui/Sheet'
import { HotelBeacon } from '@/components/viewer/HotelBeacon'

export interface CompareColumn {
  slug: string
  name: string
  place: string
  scene: 'bazen' | 'tatry'
  priceFrom: number | null
  scores: Record<AgeBand, number | null>
}

interface Candidate {
  slug: string
  name: string
  place: string
  scene: 'bazen' | 'tatry'
}

interface Query {
  deti: number[]
  od?: string
  do?: string
}

const MAX = 4

function compareHref(slugs: readonly string[], query: Query): string {
  const rest = searchToQuery(query).replace('?', '&')
  return `/porovnanie?h=${slugs.join(',')}${rest}`
}

function IndexIcon() {
  return (
    <svg className="mh-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M6 20V4M6 16h8M6 11h11M6 6h6" />
    </svg>
  )
}

function ColumnHead({ c, bands, onRemove }: { c: CompareColumn; bands: readonly AgeBand[]; onRemove?: () => void }) {
  const scores = Object.fromEntries(AGE_BANDS.map((b) => [b, { score: c.scores[b] }]))
  return (
    <div className="cmp-hc">
      <div className="cmp-thumb">
        <Scene kind={c.scene} />
      </div>
      <Link className="cmp-hname" href={`/hotel/${c.slug}`}>
        {c.name}
      </Link>
      <div className="cmp-hs">
        <BandBars scores={scores} />
        {bands.slice(0, 2).map((b) => (
          <span key={b} className={`mh-band-${sk.ageBands[b].token}`}>
            <i />
            {c.scores[b] ?? '–'}
          </span>
        ))}
      </div>
      {c.priceFrom !== null ? (
        <span className="cmp-hprice">
          {sk.compare.from} <b>{formatEur(c.priceFrom)}</b> {sk.compare.perNight}
        </span>
      ) : null}
      {onRemove ? (
        <button className="cmp-rm mh-glass mh-glass-strong" type="button" aria-label={sk.compare.remove(c.name)} onClick={onRemove}>
          <Icon name="zavriet" size={16} />
        </button>
      ) : null}
    </div>
  )
}

export function CompareView({
  columns,
  sections,
  bands,
  kids,
  backHref,
  query,
  candidates,
}: {
  columns: CompareColumn[]
  sections: CompareSection[]
  bands: AgeBand[]
  kids: string | null
  backHref: string
  query: Query
  candidates: { saved: Candidate[]; nearby: Candidate[] }
}) {
  const router = useRouter()
  const [onlyDiff, setOnlyDiff] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [toast, setToast] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const slugs = columns.map((c) => c.slug)
  const go = (next: string[]) => router.push(compareHref(next, query), { scroll: false })
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
    } catch {
      // Clipboard can be blocked; the URL is still in the address bar.
    }
    clearTimeout(timer.current)
    setToast(true)
    timer.current = setTimeout(() => setToast(false), 1800)
  }

  const visible = sections
    .map((s) => ({ ...s, rows: onlyDiff ? s.rows.filter((r) => !r.same) : s.rows }))
    .filter((s) => s.rows.length)

  return (
    <div className="cmp">
      <HotelBeacon slugs={slugs} event="compare" />
      <div className="cmp-head">
        <div className="flex flex-col gap-1.5">
          <Link className="cmp-back" href={backHref}>
            <Icon name="sipkaVlavo" size={18} />
            {sk.compare.back}
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="mx-h1">{sk.compare.title}</h1>
            <span className="cmp-ptag">{sk.nav.premium}</span>
          </div>
          <p className="mx-small">{sk.compare.better(kids)}</p>
        </div>
        <button className="cmp-switch" type="button" role="switch" aria-checked={onlyDiff} onClick={() => setOnlyDiff((v) => !v)}>
          <span>{sk.compare.onlyDiff}</span>
          <span className="cmp-track" aria-hidden="true">
            <i />
          </span>
        </button>
      </div>

      <div className="cmp-box" tabIndex={0} aria-label={sk.compare.comparing(hotelCount(columns.length))}>
        <table className="cmp-table" data-testid="compare-table">
          <thead>
            <tr>
              <th className="cmp-corner" scope="col">
                {sk.compare.comparing(hotelCount(columns.length))}
              </th>
              {columns.map((c) => (
                <th key={c.slug} className="cmp-hcell" scope="col">
                  <ColumnHead c={c} bands={bands} onRemove={columns.length > 2 ? () => go(slugs.filter((s) => s !== c.slug)) : undefined} />
                </th>
              ))}
            </tr>
          </thead>
          {visible.map((s) => (
            <tbody key={s.key}>
              <tr>
                <th className="cmp-catth" scope="rowgroup" colSpan={1}>
                  <span className="cmp-catin">
                    {s.key === 'index' ? <IndexIcon /> : <Icon name={CATEGORY_ICONS[s.key]} size={20} />}
                    {s.key === 'index' ? sk.compare.indexSection : sk.categories[s.key]}
                  </span>
                </th>
                {columns.map((c) => (
                  <td key={c.slug} className="cmp-catcell" />
                ))}
              </tr>
              {s.rows.map((r) => (
                <tr key={r.key}>
                  <th className="cmp-pname" scope="row">
                    {r.label}
                  </th>
                  {r.cells.map((cell, i) => (
                    <td key={columns[i].slug} className={cn('cmp-cell', cell.best && 'is-best', cell.unknown && 'is-unk')}>
                      <span className="cmp-cellin">
                        {cell.best ? (
                          <svg className="mh-icon" viewBox="0 0 24 24" width="16" height="16" role="img" aria-label={sk.compare.best}>
                            <path d="m5 12.5 4.5 4.5L19 7.5" />
                          </svg>
                        ) : null}
                        <span>{cell.text}</span>
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      <div className="cmp-tool mh-glass" role="toolbar" aria-label={sk.compare.title}>
        <Button variant="primary" disabled={columns.length >= MAX} onClick={() => setAddOpen(true)}>
          <Icon name="plus" size={18} />
          {sk.compare.add}
        </Button>
        <Button variant="ghost" onClick={share}>
          <Icon name="zdielat" size={18} />
          {sk.compare.share}
        </Button>
      </div>

      {toast ? (
        <div className="cmp-toast" role="status">
          {sk.compare.copied}
        </div>
      ) : null}

      <Sheet open={addOpen} onOpenChange={setAddOpen} title={sk.compare.addTitle}>
        <SheetTitle className="mx-h2">{sk.compare.addTitle}</SheetTitle>
        <p className="mx-small">{sk.compare.addLead}</p>
        {[
          { label: sk.compare.addFromLists, items: candidates.saved },
          { label: sk.compare.addNearby, items: candidates.nearby },
        ]
          .filter((g) => g.items.length)
          .map((g) => (
            <div key={g.label} className="flex flex-col gap-2">
              <p className="mx-small">{g.label}</p>
              {g.items.map((c) => (
                <div key={c.slug} className="cmp-cand">
                  <div className="cmp-thumb">
                    <Scene kind={c.scene} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="cmp-hname">{c.name}</p>
                    <p className="mx-small">{c.place}</p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setAddOpen(false)
                      go([...slugs, c.slug])
                    }}
                  >
                    {sk.compare.addOne}
                  </Button>
                </div>
              ))}
            </div>
          ))}
        {!candidates.saved.length && !candidates.nearby.length ? <p className="mx-body">{sk.compare.noCandidates}</p> : null}
      </Sheet>
    </div>
  )
}

/** Free members see what they picked and the paywall; no values are sent. */
export function CompareLocked({ columns, backHref, returnTo }: { columns: CompareColumn[]; backHref: string; returnTo: string }) {
  const [paywall, setPaywall] = useState(false)
  return (
    <div className="ls">
      <Link className="cmp-back mt-4" href={backHref}>
        <Icon name="sipkaVlavo" size={18} />
        {sk.compare.back}
      </Link>
      <div className="flex items-center gap-3">
        <h1 className="mx-h1">{sk.compare.title}</h1>
        <span className="cmp-ptag">{sk.nav.premium}</span>
      </div>
      <p className="mx-body">{sk.compare.freeLead}</p>
      <div className="flex flex-col gap-2" data-testid="compare-locked">
        {columns.map((c) => (
          <div key={c.slug} className="cmp-cand">
            <div className="cmp-thumb">
              <Scene kind={c.scene} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="cmp-hname">{c.name}</p>
              <p className="mx-small">{c.place}</p>
            </div>
            {c.priceFrom !== null ? (
              <span className="mx-small">
                {sk.compare.from} {formatEur(c.priceFrom)}
              </span>
            ) : null}
          </div>
        ))}
      </div>
      <Button variant="premium" className="w-fit" onClick={() => setPaywall(true)}>
        {sk.compare.freeCta(columns.length)}
      </Button>
      <PaywallSheet
        open={paywall}
        onOpenChange={setPaywall}
        title={sk.paywall.compareTitle}
        body={sk.paywall.compareBody}
        returnTo={returnTo}
        context="compare"
      />
    </div>
  )
}
