import { sk } from '@/copy/sk'
import type { VerificationStatus } from '@/lib/domain/types'
import { formatDate } from '@/lib/format/sk'
import { cn } from '@/lib/utils/cn'
import { Icon } from '@/components/ui/Icon'
import type { ReactNode } from 'react'

const DOT: Record<VerificationStatus, string> = {
  verified: 'overene',
  hotel_claimed: 'hotel',
  parents_reported: 'rodicia',
  computed: 'mapa',
  unknown: 'nezname',
}

export function VerificationDot({ status }: { status: VerificationStatus }) {
  return <i className={`mh-dot mh-dot-${DOT[status]}`} aria-hidden="true" />
}

export function verificationNote(status: VerificationStatus, verifiedAt: string | null, reports: number): string {
  const base = sk.verification[status]
  if (status === 'verified' && verifiedAt) return `${base} · ${formatDate(verifiedAt)}`
  if (status === 'parents_reported' && reports > 0) return `${base} · ${reports}×`
  return base
}

export function ParameterRow({
  name,
  value,
  status,
  note,
}: {
  name: string
  value: string
  status: VerificationStatus
  note: string
}) {
  return (
    <li className="mh-param">
      <span className="mh-param-name">{name}</span>
      <span className={cn('mh-param-val', status === 'unknown' && 'mh-param-val-unknown')}>{value}</span>
      <span className="mh-verif">
        <VerificationDot status={status} />
        {note}
      </span>
    </li>
  )
}

/** Structure and count of Premium parameters, never their values. */
export function LockedRows({ count, action }: { count: number; action: ReactNode }) {
  return (
    <li className="mh-lock">
      <span className="mh-lock-icon">
        <Icon name="zamok" size={22} />
      </span>
      <span className="mh-lock-lines" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="mh-lock-text">{sk.params.lockedMore(count)}</span>
      {action}
    </li>
  )
}
