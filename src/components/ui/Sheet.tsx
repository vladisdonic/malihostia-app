'use client'

import { Dialog } from '@base-ui/react/dialog'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

// Glass sheet (navigation/control layer): bottom sheet on mobile, side panel
// on desktop. Focus trap, Escape and backdrop close come from Base UI.

export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Accessible title (visually rendered by the caller when needed). */
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="ui-backdrop" />
        <Dialog.Popup className={cn('ui-sheet mh-glass mh-glass-strong', className)} aria-label={title}>
          <span className="ui-grab" aria-hidden="true" />
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export const SheetTitle = Dialog.Title
export const SheetClose = Dialog.Close
