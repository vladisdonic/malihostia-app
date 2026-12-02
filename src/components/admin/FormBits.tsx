'use client'

import { useFormStatus } from 'react-dom'
import type { ActionState } from '@/app/admin/actions'
import { cn } from '@/lib/utils/cn'

export const initialActionState: ActionState = { ok: false, message: null }

export function SubmitButton({ children, variant = 'primary', size = 'sm', className, pendingLabel, ...rest }: { children: React.ReactNode; variant?: 'primary' | 'secondary' | 'ghost' | 'premium'; size?: 'sm' | 'md'; className?: string; pendingLabel?: string } & React.ComponentProps<'button'>) {
  const { pending } = useFormStatus()
  return (
    <button {...rest} type="submit" className={cn('mh-btn', `mh-btn-${variant}`, size === 'sm' && 'mh-btn-sm', className)} disabled={pending || rest.disabled} aria-busy={pending}>
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  )
}

export function ActionMessage({ state }: { state: ActionState }) {
  if (!state.message) return null
  return (
    <p className={cn('adm-msg', state.ok ? 'is-ok' : 'is-err')} role={state.ok ? 'status' : 'alert'}>
      {state.message}
    </p>
  )
}
