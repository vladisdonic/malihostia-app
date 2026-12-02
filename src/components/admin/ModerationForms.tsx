'use client'

import { useActionState } from 'react'
import { sk } from '@/copy/sk'
import { decideClaimAction, decideEditAction, moderateReview, resolveReport } from '@/app/admin/moderation-actions'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'

export function ModerateReviewForm({ id }: { id: string }) {
  const [state, action] = useActionState(moderateReview, initialActionState)
  const t = sk.admin.reviews
  if (state.ok) return <ActionMessage state={state} />
  return (
    <form action={action} className="adm-inline">
      <input type="hidden" name="id" value={id} />
      <label className="adm-field is-grow">
        <span className="adm-label">{t.note}</span>
        <input className="adm-input" name="note" maxLength={500} />
      </label>
      <SubmitButton name="decision" value="publish">
        {t.publish}
      </SubmitButton>
      <SubmitButton name="decision" value="reject" variant="ghost">
        {t.reject}
      </SubmitButton>
      <ActionMessage state={state} />
    </form>
  )
}

export function ResolveReportForm({ id }: { id: string }) {
  const [state, action] = useActionState(resolveReport, initialActionState)
  const t = sk.admin.reports
  if (state.ok) return <ActionMessage state={state} />
  return (
    <form action={action} className="adm-actions">
      <input type="hidden" name="id" value={id} />
      <SubmitButton name="status" value="resolved">
        {t.resolve}
      </SubmitButton>
      <SubmitButton name="status" value="dismissed" variant="ghost">
        {t.dismiss}
      </SubmitButton>
      <ActionMessage state={state} />
    </form>
  )
}

export function DecideForm({ id, kind }: { id: string; kind: 'claim' | 'edit' }) {
  const [state, action] = useActionState(kind === 'claim' ? decideClaimAction : decideEditAction, initialActionState)
  const t = sk.admin.claims
  if (state.ok) return <ActionMessage state={state} />
  return (
    <form action={action} className="adm-actions">
      <input type="hidden" name="id" value={id} />
      <SubmitButton name="decision" value="approve">
        {t.approve}
      </SubmitButton>
      <SubmitButton name="decision" value="reject" variant="ghost">
        {t.reject}
      </SubmitButton>
      <ActionMessage state={state} />
    </form>
  )
}
