'use client'

import { useState, useTransition } from 'react'
import { sk } from '@/copy/sk'
import { shareList } from '@/app/(public)/ucet/zoznamy/actions'
import { cn } from '@/lib/utils/cn'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Sheet, SheetTitle } from '@/components/ui/Sheet'

export function ShareList({ listId, name, premium, initialToken }: { listId: string; name: string; premium: boolean; initialToken: string | null }) {
  const [open, setOpen] = useState(false)
  const [token, setToken] = useState(initialToken)
  const [copied, setCopied] = useState(false)
  const [pending, start] = useTransition()
  const url = token && typeof window !== 'undefined' ? `${window.location.origin}/z/${token}` : ''

  return (
    <>
      <button
        className={cn('ls-tbtn', !premium && 'is-locked')}
        type="button"
        onClick={() => {
          setOpen(true)
          if (premium && !token) {
            start(async () => {
              const res = await shareList({ listId })
              if (res.ok) setToken(res.token)
            })
          }
        }}
      >
        <Icon name={premium ? 'zdielat' : 'zamok'} size={18} />
        {sk.lists.share}
        {!premium ? <span className="ls-tag">Premium</span> : null}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={premium ? sk.lists.shareTitle(name) : sk.lists.sharePremiumTitle}>
        {premium ? (
          <>
            <SheetTitle className="mx-h3">{sk.lists.shareTitle(name)}</SheetTitle>
            <div className="ls-linkbox" aria-busy={pending}>
              <span>{url.replace(/^https?:\/\//, '')}</span>
              <Button
                variant="primary"
                size="sm"
                disabled={!token}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(url)
                    setCopied(true)
                  } catch {
                    // Clipboard blocked: the link stays visible to copy by hand.
                  }
                }}
              >
                {sk.lists.copy}
              </Button>
            </div>
            {copied ? (
              <p className="mx-small text-ink" role="status">
                {sk.lists.copied}
              </p>
            ) : null}
            <p className="mx-small">{sk.lists.shareNote}</p>
          </>
        ) : (
          <>
            <span className="ls-tag">Premium</span>
            <SheetTitle className="mx-h1" style={{ fontSize: 26, lineHeight: '32px' }}>
              {sk.lists.sharePremiumTitle}
            </SheetTitle>
            <p className="mx-body">{sk.lists.sharePremiumBody}</p>
            <ButtonLink variant="premium" href={`/premium?dalej=${encodeURIComponent(`/ucet/zoznamy/${listId}`)}`}>
              {sk.lists.seePremium}
            </ButtonLink>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {sk.lists.notNow}
            </Button>
          </>
        )}
      </Sheet>
    </>
  )
}
