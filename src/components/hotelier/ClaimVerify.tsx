'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { claimHotel, switchAccount, type ClaimState } from '@/app/hotelier/actions'
import { sk } from '@/copy/sk'
import { SubmitButton } from '@/components/admin/FormBits'
import { ButtonLink } from '@/components/ui/Button'
import { ClaimStepper } from './HotelierTop'

// Step 2 of the claim (Hotely prototype): the prototype's e-mail code is the
// magic link the user already signed in with – an address on the hotel's
// domain claims instantly; otherwise an editor calls the number on the
// hotel's website.

export function ClaimVerify({ hotel, email, domainMatch }: { hotel: { id: string; name: string; host: string | null; taken: boolean }; email: string | null; domainMatch: boolean }) {
  const t = sk.hotelier
  const [state, action] = useActionState<ClaimState, FormData>(claimHotel, { outcome: null })
  const [mode, setMode] = useState<'email' | 'phone'>(domainMatch ? 'email' : 'phone')

  if (state.outcome === 'approved') {
    return (
      <>
        <ClaimStepper step={2} />
        <p className="mx-eyebrow">{hotel.name}</p>
        <h1 className="mx-h1">{t.doneTitle}</h1>
        <p className="mx-body">{t.doneBody}</p>
        <ButtonLink variant="primary" href={`/hotelier/${hotel.id}`} className="w-fit">
          {t.openDashboard}
        </ButtonLink>
      </>
    )
  }
  if (state.outcome === 'pending' || state.outcome === 'duplicate') {
    return (
      <>
        <ClaimStepper step={2} />
        <h1 className="mx-h1">{t.pendingTitle}</h1>
        <p className="mx-body">{state.outcome === 'duplicate' ? t.duplicate : t.pendingBody}</p>
        <ButtonLink variant="secondary" href="/hotelier" className="w-fit">
          {t.yourClaims}
        </ButtonLink>
      </>
    )
  }
  if (hotel.taken || state.outcome === 'taken') {
    return (
      <>
        <ClaimStepper step={1} />
        <h1 className="mx-h1">{hotel.name}</h1>
        <p className="hx-err" role="alert">
          {t.taken}
        </p>
        <Link className="mx-link" href="/hotelier/prevziat">
          {t.back}
        </Link>
      </>
    )
  }

  return (
    <>
      <ClaimStepper step={1} />
      <p className="mx-eyebrow">{hotel.name}</p>
      <h1 className="mx-h1">{t.verifyTitle}</h1>
      <form action={action} className="hx-stack">
        <input type="hidden" name="hotelId" value={hotel.id} />
        <div className="hx-stack" role="radiogroup" aria-label={t.verifyTitle}>
          <label className={domainMatch ? 'hx-opt' : 'hx-opt is-disabled'}>
            <input type="radio" name="mode" value="email" checked={mode === 'email'} onChange={() => setMode('email')} disabled={!domainMatch} />
            <div>
              <b>{t.viaEmailTitle}</b>
              <span>{domainMatch && email && hotel.host ? t.viaEmailOk(email, hotel.host) : t.viaEmailNo(email, hotel.host)}</span>
            </div>
          </label>
          <label className="hx-opt">
            <input type="radio" name="mode" value="phone" checked={mode === 'phone'} onChange={() => setMode('phone')} />
            <div>
              <b>{t.viaPhoneTitle}</b>
              <span>{t.viaPhoneBody}</span>
            </div>
          </label>
        </div>
        {mode === 'phone' ? (
          <div>
            <label className="hx-label" htmlFor="hxMsg">
              {t.messageLabel}
            </label>
            <textarea className="hx-ta" id="hxMsg" name="message" maxLength={500} required minLength={5} placeholder={t.messagePlaceholder} defaultValue={state.values?.message ?? ''} />
          </div>
        ) : null}
        {state.outcome === 'error' && state.message ? (
          <p className="hx-err" role="alert">
            {state.message}
          </p>
        ) : null}
        <div className="hx-row">
          <SubmitButton variant="primary" size="md">
            {mode === 'email' ? t.claimNow : t.requestCall}
          </SubmitButton>
          <Link className="mx-link" href="/hotelier/prevziat">
            {t.back}
          </Link>
        </div>
      </form>
      {!domainMatch && hotel.host ? (
        <form action={switchAccount}>
          <input type="hidden" name="hotelId" value={hotel.id} />
          <button type="submit" className="hx-linkbtn">
            {t.switchAccount}
          </button>
        </form>
      ) : null}
    </>
  )
}
