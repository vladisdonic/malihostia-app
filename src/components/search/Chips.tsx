import type { ComponentProps, ReactNode } from 'react'
import { sk } from '@/copy/sk'
import type { AgeBand } from '@/lib/domain/types'
import { cn } from '@/lib/utils/cn'
import { Icon } from '@/components/ui/Icon'

/** Age chip: a pencil tick in the band colour + label, never colour alone. */
export function AgeChip({
  band,
  pressed,
  children,
  hint,
  className,
  ...rest
}: { band: AgeBand; pressed?: boolean; children: ReactNode; hint?: ReactNode } & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn('mh-age', `mh-band-${sk.ageBands[band].token}`, className)}
      {...rest}
    >
      <span className="mh-age-mark" aria-hidden="true" />
      {children}
      {hint ? <small>{hint}</small> : null}
    </button>
  )
}

export function AddChildChip(props: ComponentProps<'button'>) {
  return (
    <button type="button" className="mh-age mh-age-add" {...props}>
      <Icon name="plus" size={18} />
      {sk.search.addKid}
    </button>
  )
}

/** Filter chip; `locked` is a Premium filter for a free user (vres, lock icon). */
export function FilterChip({
  pressed,
  locked,
  children,
  className,
  ...rest
}: { pressed?: boolean; locked?: boolean; children: ReactNode } & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      aria-pressed={locked ? undefined : pressed}
      className={cn('mh-chip', locked && 'mh-chip-locked', className)}
      {...rest}
    >
      {locked ? <Icon name="zamok" size={16} /> : null}
      {children}
      {locked ? <span className="mh-chip-tag">Premium</span> : null}
    </button>
  )
}
