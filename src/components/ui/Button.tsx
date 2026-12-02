import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'premium' | 'booking'

interface CommonProps {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  className?: string
  children: ReactNode
}

function classes({ variant = 'secondary', size = 'md', className }: Omit<CommonProps, 'children'>) {
  return cn('mh-btn', `mh-btn-${variant}`, size === 'sm' && 'mh-btn-sm', className)
}

export function Button({ variant, size, className, ...rest }: CommonProps & ComponentProps<'button'>) {
  return <button type="button" className={classes({ variant, size, className })} {...rest} />
}

/** Internal link styled as a button. */
export function ButtonLink({ variant, size, className, ...rest }: CommonProps & ComponentProps<typeof Link>) {
  return <Link className={cn(classes({ variant, size, className }), 'no-underline')} {...rest} />
}
