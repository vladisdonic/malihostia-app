'use client'

import { sk } from '@/copy/sk'
import { formatDate, slovakDate } from '@/lib/format/sk'
import { Button } from '@/components/ui/Button'
import { useViewer } from '@/components/viewer/ViewerProvider'
import { useOpenPremium } from './PremiumSheetProvider'

/** Price card on the Premium page; shows the active state to members. */
export function PremiumCard() {
  const state = useViewer()
  const open = useOpenPremium()
  const v = state.status === 'ready' ? state.viewer : null

  if (v?.premium) {
    const until = v.premiumUntil ? formatDate(slovakDate(v.premiumUntil)) : null
    return (
      <div className="pm-card" data-testid="premium-active">
        <p className="mx-eyebrow pm-vres">{sk.premiumPage.activeEyebrow}</p>
        {until ? <p className="mx-h2">{sk.premiumPage.activeUntil(until)}</p> : null}
        <p className="mx-small text-ink">
          {v.premiumSource === 'grant' ? sk.premiumPage.activeGrant : v.cancelScheduled ? sk.premiumPage.activeCancelled : sk.premiumPage.activeReminder}
        </p>
        {v.premiumSource === 'subscription' ? (
          <form action="/api/stripe/portal" method="post">
            <button className="mh-btn mh-btn-secondary" type="submit">
              {sk.premiumPage.manage}
            </button>
          </form>
        ) : null}
      </div>
    )
  }

  return (
    <div className="pm-card">
      <p className="mx-eyebrow pm-vres">{sk.premiumPage.yearly}</p>
      <div className="pm-price">
        <b>{sk.paywall.price}</b>
        <span className="mx-small">{sk.paywall.perYear}</span>
      </div>
      <p className="mx-small">{sk.premiumPage.monthly}</p>
      <p className="mx-h3" style={{ fontWeight: 600 }}>
        {sk.premiumPage.pitch}
      </p>
      <Button variant="premium" className="w-full" onClick={open}>
        {sk.paywall.cta}
      </Button>
      <p className="pm-fine">{sk.premiumPage.renewShort}</p>
    </div>
  )
}

export function PremiumFinalCta() {
  const state = useViewer()
  const open = useOpenPremium()
  if (state.status === 'ready' && state.viewer.premium) return null
  return (
    <section className="pm-final">
      <div className="flex flex-col gap-1.5">
        <p className="mx-h2">{sk.premiumPage.finalTitle}</p>
        <p className="mx-small">{sk.premiumPage.finalPrice}</p>
      </div>
      <Button variant="premium" onClick={open}>
        {sk.premiumPage.finalCta}
      </Button>
    </section>
  )
}
