'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { sk } from '@/copy/sk'
import { formatDate, slovakDate } from '@/lib/format/sk'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Sheet, SheetTitle } from '@/components/ui/Sheet'
import { useRefreshViewer, useViewer } from '@/components/viewer/ViewerProvider'
import { track } from '@/lib/analytics/track'
import { Confetti } from './Confetti'
import { EmbeddedPayment, stripeAvailable } from './EmbeddedPayment'
import { PremiumPerks } from './PremiumPerks'

// Paywall and payment in one sheet (Premium prototype):
//   offer → (sign in) → consent → embedded Stripe checkout → done.
// Premium itself is enforced by RLS; this only sells and confirms it.

export type PaywallContext = keyof typeof sk.paywall.returnText
type Step = 'offer' | 'signin' | 'consent' | 'checkout' | 'processing' | 'done'
type Checkout = { state: 'loading' } | { state: 'ready'; clientSecret: string; sessionId: string } | { state: 'error'; message: string }

const POLL_FOR_MS = 45_000
const POLL_INTERVAL_MS = 1500

function withPremiumReturn(returnTo: string): string {
  return `/premium?kupit=1&dalej=${encodeURIComponent(returnTo)}`
}

interface PaywallProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  body?: string
  /** Where the buyer continues after payment. */
  returnTo: string
  context?: PaywallContext
  initialStep?: 'offer' | 'consent'
  /** Called once Premium is active (reload Premium data in place). */
  onUnlocked?: () => void
}

export function PaywallSheet(props: PaywallProps) {
  const [celebrate, setCelebrate] = useState(false)
  const celebrateTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(celebrateTimer.current), [])
  return (
    <>
      <Sheet open={props.open} onOpenChange={props.onOpenChange} title={props.title} className="pm-sheet">
        {/* The popup unmounts when closed, so every opening starts fresh. */}
        <PaywallFlow
          {...props}
          onCelebrate={() => {
            setCelebrate(true)
            clearTimeout(celebrateTimer.current)
            celebrateTimer.current = setTimeout(() => setCelebrate(false), 1500)
          }}
        />
      </Sheet>
      {celebrate ? <Confetti /> : null}
    </>
  )
}

function PaywallFlow({
  onOpenChange,
  title,
  body,
  returnTo,
  context = 'page',
  initialStep = 'offer',
  onUnlocked,
  onCelebrate,
}: PaywallProps & { onCelebrate: () => void }) {
  const router = useRouter()
  const viewer = useViewer()
  const refreshViewer = useRefreshViewer()
  const [step, setStep] = useState<Step>(initialStep)
  const [agree, setAgree] = useState(false)
  const [checkout, setCheckout] = useState<Checkout>({ state: 'loading' })
  const [until, setUntil] = useState<string | null>(null)
  const [slow, setSlow] = useState(false)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => track('paywall_view', { context }), [context])

  const signedIn = viewer.status === 'ready' && viewer.viewer.signedIn

  const startCheckout = async () => {
    track('checkout_start', { context })
    setStep('checkout')
    setCheckout({ state: 'loading' })
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ consent: true, returnTo }),
      })
      if (res.status === 401) return setStep('signin')
      if (res.status === 409) {
        const v = await refreshViewer()
        return finish(v.premiumUntil ?? null)
      }
      if (!res.ok) {
        return setCheckout({
          state: 'error',
          message: res.status === 503 ? sk.paywall.paymentUnavailable : sk.paywall.paymentFailed,
        })
      }
      const data = (await res.json()) as {
        clientSecret: string
        sessionId: string
      }
      setCheckout({
        state: 'ready',
        clientSecret: data.clientSecret,
        sessionId: data.sessionId,
      })
    } catch {
      setCheckout({ state: 'error', message: sk.paywall.paymentFailed })
    }
  }

  const finish = (periodEnd: string | null) => {
    setUntil(periodEnd)
    setStep('done')
    onCelebrate()
    onUnlocked?.()
    // Dynamic pages (results, compare, account) re-render with Premium data.
    router.refresh()
  }

  const onPaid = async () => {
    if (checkout.state !== 'ready') return
    setStep('processing')
    const deadline = Date.now() + POLL_FOR_MS
    while (alive.current && Date.now() < deadline) {
      try {
        const res = await fetch(`/api/stripe/checkout/status?session_id=${encodeURIComponent(checkout.sessionId)}`, { cache: 'no-store' })
        if (res.ok) {
          const s = (await res.json()) as {
            state: string
            premium?: boolean
            periodEnd?: string | null
          }
          if (s.state === 'complete' && s.premium) {
            await refreshViewer()
            return finish(s.periodEnd ?? null)
          }
        }
      } catch {
        // keep polling
      }
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS))
    }
    if (alive.current) setSlow(true)
  }

  return (
    <>
      {step === 'offer' ? (
        <div className="pm-step">
          <span className="mx-eyebrow pm-vres">{sk.paywall.eyebrow}</span>
          <SheetTitle className="mx-h2" style={{ marginTop: -8 }}>
            {title}
          </SheetTitle>
          {body ? <p className="mx-body text-ink">{body}</p> : null}
          <PremiumPerks />
          <div>
            <div className="pm-price">
              <b>{sk.paywall.price}</b>
              <span className="mx-small">{sk.paywall.perYear}</span>
            </div>
            <p className="mx-small mt-1">{sk.paywall.monthly}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Button variant="premium" className="w-full" onClick={() => setStep(signedIn ? 'consent' : 'signin')}>
              {sk.paywall.cta}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => onOpenChange(false)}>
              {sk.paywall.later}
            </Button>
          </div>
          <p className="pm-fine">{sk.paywall.renewNote}</p>
        </div>
      ) : null}

      {step === 'signin' ? (
        <div className="pm-step">
          <span className="mx-eyebrow pm-vres">{sk.paywall.eyebrow}</span>
          <SheetTitle className="mx-h2" style={{ marginTop: -8 }}>
            {sk.paywall.signInTitle}
          </SheetTitle>
          <p className="mx-body">{sk.paywall.signInBody}</p>
          <ButtonLink variant="primary" className="w-full" href={`/prihlasenie?dalej=${encodeURIComponent(withPremiumReturn(returnTo))}`}>
            {sk.paywall.signIn}
          </ButtonLink>
          <Button variant="ghost" className="w-full" onClick={() => setStep('offer')}>
            {sk.paywall.back}
          </Button>
        </div>
      ) : null}

      {step === 'consent' ? (
        <div className="pm-step">
          <span className="mx-eyebrow pm-vres">{sk.paywall.consentEyebrow}</span>
          <SheetTitle className="mx-h2" style={{ marginTop: -8 }}>
            {sk.paywall.consentTitle}
          </SheetTitle>
          <div className="pm-sumrow">
            <span>{sk.paywall.summary}</span>
            <b>{sk.paywall.price}</b>
          </div>
          <label className="pm-consent">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>{sk.paywall.consent}</span>
          </label>
          <p className="mx-small">
            {sk.paywall.termsBefore}
            <Link className="mx-link" href="/obchodne-podmienky" target="_blank">
              {sk.paywall.termsLink}
            </Link>
            .
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setStep('offer')}>
              {sk.paywall.back}
            </Button>
            <Button variant="premium" className="flex-1" disabled={!agree || !stripeAvailable()} onClick={startCheckout}>
              {sk.paywall.toPayment}
            </Button>
          </div>
          {!stripeAvailable() ? <p className="pm-fine">{sk.paywall.paymentUnavailable}</p> : null}
        </div>
      ) : null}

      {step === 'checkout' ? (
        <div className="pm-step">
          <div className="flex items-center gap-2">
            <button className="pm-round" type="button" aria-label={sk.paywall.back} onClick={() => setStep('consent')}>
              <Icon name="sipkaVlavo" size={22} />
            </button>
            <SheetTitle className="mx-h3">{sk.paywall.paymentTitle}</SheetTitle>
          </div>
          {checkout.state === 'loading' ? (
            <p className="mx-small" role="status">
              {sk.paywall.paymentLoading}
            </p>
          ) : null}
          {checkout.state === 'error' ? (
            <div className="flex flex-col gap-3" role="alert">
              <p className="mx-body text-ink">{checkout.message}</p>
              <Button variant="secondary" onClick={startCheckout}>
                {sk.paywall.retry}
              </Button>
            </div>
          ) : null}
          {checkout.state === 'ready' ? <EmbeddedPayment clientSecret={checkout.clientSecret} onComplete={onPaid} /> : null}
          <p className="pm-fine text-center">{sk.paywall.securePay}</p>
        </div>
      ) : null}

      {step === 'processing' ? (
        <div className="pm-step pm-done" role="status">
          {slow ? null : <span className="pm-spin" aria-hidden="true" />}
          <SheetTitle className="mx-h3">{slow ? sk.paywall.processingSlow : sk.paywall.processing}</SheetTitle>
        </div>
      ) : null}

      {step === 'done' ? (
        <div className="pm-step pm-done" role="status">
          <span className="pm-done-ic">
            <Icon name="check" size={32} />
          </span>
          <SheetTitle className="mx-h2">{sk.paywall.doneTitle}</SheetTitle>
          {until ? <p className="mx-body text-ink">{sk.paywall.doneUntil(formatDate(slovakDate(until)))}</p> : null}
          <p className="mx-small">{sk.paywall.returnText[context]}</p>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {sk.paywall.continue}
          </Button>
        </div>
      ) : null}
    </>
  )
}
