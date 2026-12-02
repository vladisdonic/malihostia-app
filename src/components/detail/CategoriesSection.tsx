'use client'

import { useEffect, useState } from 'react'
import { sk } from '@/copy/sk'
import type { CategoryScores, CategoryView } from '@/lib/catalog/queries'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { formatAttributeValue } from '@/lib/format/attribute-value'
import { ageWord } from '@/lib/format/sk'
import { ageBandForAge } from '@/lib/domain/age'
import { cn } from '@/lib/utils/cn'
import { LockedRows, ParameterRow, verificationNote } from '@/components/hotel/ParameterRow'
import { PaywallSheet } from '@/components/premium/PaywallSheet'
import { AgeChip } from '@/components/search/Chips'
import { Button } from '@/components/ui/Button'
import { CATEGORY_ICONS, Icon } from '@/components/ui/Icon'
import { useIsPremium } from '@/components/viewer/ViewerProvider'
import { useFamily } from './useFamily'

export function CategoriesSection({
  slug,
  categories: freeCategories,
  scores,
  parameterCount,
  returnTo,
}: {
  slug: string
  /** Free values from the static page; Premium ones are loaded for members. */
  categories: CategoryView[]
  scores: CategoryScores
  parameterCount: number
  returnTo: string
}) {
  const family = useFamily()
  const premium = useIsPremium()
  const [premiumCategories, setPremiumCategories] = useState<CategoryView[] | null>(null)
  const [justUnlocked, setJustUnlocked] = useState(false)
  useEffect(() => {
    if (!premium) return
    const controller = new AbortController()
    // A transient failure must not leave a paying member looking at locks.
    const load = async () => {
      for (let attempt = 0; attempt < 3 && !controller.signal.aborted; attempt++) {
        try {
          const r = await fetch(`/api/hotels/${encodeURIComponent(slug)}/parametre`, { cache: 'no-store', signal: controller.signal })
          if (r.ok) return setPremiumCategories(((await r.json()) as { categories: CategoryView[] }).categories)
          if (r.status === 401 || r.status === 403 || r.status === 404) return
        } catch {
          if (controller.signal.aborted) return
        }
        await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)))
      }
    }
    void load()
    return () => controller.abort()
  }, [premium, slug])
  const categories = premiumCategories ?? freeCategories
  const unlocked = premiumCategories !== null
  const kidChoices = family.hasKids
    ? family.ages.map((age) => ({ age, band: ageBandForAge(age) })).filter((k, i, a) => a.findIndex((x) => x.band === k.band) === i)
    : AGE_BANDS.map((band) => ({ age: null as number | null, band }))
  const [band, setBand] = useState<AgeBand | null>(null)
  const active = band ?? kidChoices[0].band
  const [open, setOpen] = useState<Record<string, boolean>>({ water: true })
  const [paywall, setPaywall] = useState<{ title: string; body: string } | null>(null)
  const bandLabel = sk.ageBands[active].label

  return (
    <section className="det-sec" aria-labelledby="det-found">
      <div className="det-cats-head">
        <div className="flex flex-col gap-1.5">
          <h2 id="det-found" className="mx-h2">
            {sk.detail.foundTitle}
          </h2>
          <p className="mx-small">
            {sk.detail.parameterCount(parameterCount)} {sk.detail.foundNote(!unlocked)}
          </p>
        </div>
        <div className="det-for" role="group" aria-label={sk.detail.scoreForGroup}>
          <span className="mx-small">{sk.detail.scoreFor}</span>
          {kidChoices.map((k) => (
            <AgeChip key={k.band} band={k.band} pressed={active === k.band} onClick={() => setBand(k.band)}>
              {k.age !== null ? `${k.age} ${ageWord(k.age)} · ${sk.ageBands[k.band].label}` : sk.ageBands[k.band].label}
            </AgeChip>
          ))}
        </div>
      </div>

      <div className="det-cats">
        {categories.map((c) => {
          const isOpen = !!open[c.key]
          const score = scores[active][c.key].score
          const panelId = `det-cat-${c.key}`
          return (
            <div key={c.key} className={cn('mh-cat', isOpen && 'is-open', justUnlocked && 'pm-unlocked')}>
              <button
                className="det-cat-head"
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen((o) => ({ ...o, [c.key]: !o[c.key] }))}
              >
                <span className="mh-cat-icon">
                  <Icon name={CATEGORY_ICONS[c.key]} size={22} />
                </span>
                <span className="mh-cat-title">{sk.categories[c.key]}</span>
                <span className="mh-cat-score">
                  <b>{score ?? '–'}</b>
                  <span>{score === null ? sk.zarubna.lowData : sk.detail.categoryScoreFor(bandLabel)}</span>
                </span>
                <svg className="mh-icon det-chev" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              <div className="det-acc" id={panelId}>
                <div>
                  <ul className="mh-params">
                    {c.parameters.map((p) => (
                      <ParameterRow
                        key={p.key}
                        name={p.label}
                        value={formatAttributeValue(p.attribute, p.value, p.detail)}
                        status={p.verification}
                        note={verificationNote(p.verification, p.verifiedAt, p.reportsCount)}
                      />
                    ))}
                    {c.lockedCount > 0 ? (
                      <LockedRows
                        count={c.lockedCount}
                        action={
                          <Button
                            variant="premium"
                            size="sm"
                            onClick={() =>
                              setPaywall({
                                title: sk.detail.lockedTitle,
                                body: sk.detail.lockedCategoryBody(sk.categories[c.key], c.lockedCount),
                              })
                            }
                          >
                            {sk.params.unlock}
                          </Button>
                        }
                      />
                    ) : null}
                  </ul>
                  <div className="det-params-foot" />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <PaywallSheet
        open={paywall !== null}
        onOpenChange={(v) => !v && setPaywall(null)}
        title={paywall?.title ?? ''}
        body={paywall?.body ?? ''}
        returnTo={returnTo}
        context="params"
        onUnlocked={() => setJustUnlocked(true)}
      />
    </section>
  )
}
