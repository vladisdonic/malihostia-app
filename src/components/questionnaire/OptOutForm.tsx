'use client'

import { useActionState } from 'react'
import { sk } from '@/copy/sk'
import { optOutOfQuestionnaires, type QuestionnaireState } from '@/app/(public)/dotaznik/[token]/actions'

const initial: QuestionnaireState = { status: 'idle', message: null }

export function OptOutForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(optOutOfQuestionnaires, initial)
  if (state.status === 'done') {
    return (
      <p className="mx-body" role="status">
        {state.message}
      </p>
    )
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="token" value={token} />
      {state.status === 'error' ? (
        <p className="mx-warn" role="alert">
          {state.message}
        </p>
      ) : null}
      <button className="mh-btn mh-btn-secondary w-fit" type="submit" disabled={pending} aria-busy={pending}>
        {sk.questionnaire.optOutButton}
      </button>
    </form>
  )
}
