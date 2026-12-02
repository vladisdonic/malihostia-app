'use client'

import { useActionState } from 'react'
import { sk } from '@/copy/sk'
import { deleteAccount, type DeleteState } from '@/app/(public)/ucet/actions'

export function DeleteAccount() {
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteAccount, { error: null })
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="auth-label" htmlFor="delete-confirm">
        {sk.account.deleteConfirmLabel}
      </label>
      <input className="auth-input" id="delete-confirm" name="confirm" autoComplete="off" aria-invalid={!!state.error} />
      {state.error ? (
        <p className="auth-err" role="alert">
          {state.error}
        </p>
      ) : null}
      <button className="mh-btn mh-btn-secondary w-fit" type="submit" disabled={pending} style={{ color: 'var(--pozor)' }}>
        {sk.account.deleteButton}
      </button>
    </form>
  )
}
