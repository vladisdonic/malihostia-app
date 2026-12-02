'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { sk } from '@/copy/sk'
import { sendMagicLink, signInWithGoogle, type LoginState } from '@/app/(auth)/prihlasenie/actions'
import { Icon } from '@/components/ui/Icon'

export function LoginForm({ next, googleEnabled, linkError }: { next: string; googleEnabled: boolean; linkError: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendMagicLink, { status: 'idle' })

  if (state.status === 'sent') {
    return (
      <div className="auth-screen">
        <svg className="auth-ill" viewBox="0 0 200 150" width="200" height="150" role="img" aria-label="Ilustrácia: obálka so srdiečkom">
          <rect className="auth-ill-line" x="30" y="40" width="140" height="92" rx="10" />
          <path className="auth-ill-line" d="M30 50l70 48 70-48" />
          <path className="auth-ill-acc" d="M100 30c-6-10-22-6-18 6 3 8 18 16 18 16s15-8 18-16c4-12-12-16-18-6Z" />
        </svg>
        <div className="flex flex-col gap-2.5">
          <h1 className="mx-h1">{sk.auth.checkTitle}</h1>
          <p className="mx-body" role="status">
            {sk.auth.checkBody(state.email)}
          </p>
        </div>
        <form action={action} className="auth-foot">
          <input type="hidden" name="email" value={state.email} />
          <input type="hidden" name="next" value={next} />
          <button className="auth-textbtn" type="submit" disabled={pending}>
            {sk.auth.resend}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="auth-screen">
      <div className="mt-10 flex flex-col gap-3">
        <h1 className="mx-display">{sk.auth.title}</h1>
        <p className="mx-body">{sk.auth.lead}</p>
      </div>
      {linkError ? (
        <p className="auth-err" role="alert">
          {sk.auth.linkFailed}
        </p>
      ) : null}
      <form action={action} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="next" value={next} />
        <div>
          <label className="auth-label" htmlFor="login-email">
            {sk.auth.email}
          </label>
          <input
            className="auth-input"
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder={sk.auth.emailPlaceholder}
            aria-invalid={state.status === 'error'}
            aria-describedby={state.status === 'error' ? 'login-error' : undefined}
          />
          {state.status === 'error' ? (
            <p className="auth-err mt-2" id="login-error" role="alert">
              {state.message}
            </p>
          ) : null}
        </div>
        <button className="mh-btn mh-btn-primary w-full" type="submit" disabled={pending}>
          {sk.auth.send}
        </button>
      </form>
      {googleEnabled ? (
        <>
          <div className="auth-or">{sk.auth.or}</div>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <button className="mh-btn mh-btn-secondary w-full" type="submit">
              <Icon name="profil" size={20} />
              {sk.auth.google}
            </button>
          </form>
        </>
      ) : null}
      <p className="auth-hint mt-auto">
        Prihlásením súhlasíte s{' '}
        <Link className="mx-link" style={{ minHeight: 0, display: 'inline' }} href="/obchodne-podmienky">
          {sk.auth.terms}
        </Link>{' '}
        a{' '}
        <Link className="mx-link" style={{ minHeight: 0, display: 'inline' }} href="/ochrana-sukromia">
          {sk.auth.privacy}
        </Link>
        .
      </p>
    </div>
  )
}
