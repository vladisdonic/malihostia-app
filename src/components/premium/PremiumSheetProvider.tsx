'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { sk } from '@/copy/sk'
import { safeRedirect } from '@/lib/security/safe-redirect'
import { useViewer } from '@/components/viewer/ViewerProvider'
import { PaywallSheet } from './PaywallSheet'

// One paywall for the whole Premium page. `?kupit=1` (back from sign-in)
// reopens it at the consent step; `?dalej=` is where "Pokračovať" goes.

const OpenContext = createContext<() => void>(() => {})

export function useOpenPremium(): () => void {
  return useContext(OpenContext)
}

export function PremiumSheetProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const params = useSearchParams()
  const viewer = useViewer()
  const next = safeRedirect(params.get('dalej'), '/premium')
  const resume = params.get('kupit') === '1'
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<'offer' | 'consent'>('offer')
  const unlocked = useRef(false)
  // Once the viewer is known, resume the purchase (adjusting state during
  // render instead of in an effect, see react.dev "you might not need an effect").
  const [seenStatus, setSeenStatus] = useState(viewer.status)
  if (viewer.status !== seenStatus) {
    setSeenStatus(viewer.status)
    if (resume && viewer.status === 'ready' && viewer.viewer.signedIn && !viewer.viewer.premium) {
      setStep('consent')
      setOpen(true)
    }
  }

  const onOpenChange = (value: boolean) => {
    setOpen(value)
    if (!value && unlocked.current && next !== '/premium') router.push(next)
  }

  return (
    <OpenContext.Provider
      value={() => {
        setStep('offer')
        setOpen(true)
      }}
    >
      {children}
      <PaywallSheet
        open={open}
        onOpenChange={onOpenChange}
        title={sk.paywall.pageTitle}
        returnTo={next}
        context="page"
        initialStep={step}
        onUnlocked={() => {
          unlocked.current = true
        }}
      />
    </OpenContext.Provider>
  )
}
