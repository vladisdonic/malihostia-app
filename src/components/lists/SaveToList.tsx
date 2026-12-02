'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useTransition } from 'react'
import { sk } from '@/copy/sk'
import { addToList, createList, myListsForSave, removeFromList } from '@/app/(public)/ucet/zoznamy/actions'
import { FREE_LIST_LIMIT } from '@/lib/lists/limits'
import { cn } from '@/lib/utils/cn'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Sheet, SheetTitle } from '@/components/ui/Sheet'
import { useViewer } from '@/components/viewer/ViewerProvider'

type Lists = { id: string; name: string; count: number; shared: boolean; hotelSlugs: string[] }[]

/**
 * Heart button: signed-out visitors go to sign-in (and come back), signed-in
 * users pick a list or create one in a sheet.
 */
export function SaveToList({
  hotelSlug,
  hotelName,
  place,
  className,
  label,
}: {
  hotelSlug: string
  hotelName: string
  place: string
  className: string
  /** Visible label (desktop detail); icon-only when omitted. */
  label?: string
}) {
  const pathname = usePathname() ?? '/'
  const { status, viewer } = useViewer()
  const [open, setOpen] = useState(false)
  const [lists, setLists] = useState<Lists | null>(null)
  const [choice, setChoice] = useState<string>('new')
  const [name, setName] = useState(sk.lists.defaultName(new Date().getFullYear() + 1))
  const [done, setDone] = useState<{ id: string; name: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const saved = !!lists?.some((l) => l.hotelSlugs.includes(hotelSlug))

  if (status === 'ready' && !viewer.signedIn) {
    return (
      <Link className={className} href={`/prihlasenie?dalej=${encodeURIComponent(pathname)}`} aria-label={sk.card.save}>
        <Icon name="srdce" size={22} />
        {label ? <span className="det-gbtn-label">{label}</span> : null}
      </Link>
    )
  }

  const load = () =>
    start(async () => {
      const res = await myListsForSave()
      if (res.ok) {
        setLists(res.lists)
        setChoice(res.lists.find((l) => !l.hotelSlugs.includes(hotelSlug))?.id ?? (res.lists.length ? res.lists[0].id : 'new'))
      }
    })

  const canCreate = viewer?.premium || (lists?.length ?? 0) < FREE_LIST_LIMIT

  const confirm = () => {
    setError(null)
    start(async () => {
      if (choice === 'new') {
        const res = await createList({ name, hotelSlug })
        if (!res.ok) return setError(res.error === 'limit' ? sk.lists.limitHint : sk.lists.failed)
        setDone({ id: res.id, name: name.trim() })
      } else {
        const res = await addToList({ listId: choice, hotelSlug })
        if (!res.ok) return setError(sk.lists.failed)
        setDone({ id: choice, name: lists?.find((l) => l.id === choice)?.name ?? '' })
      }
      const refreshed = await myListsForSave()
      if (refreshed.ok) setLists(refreshed.lists)
    })
  }

  return (
    <>
      <button
        type="button"
        className={cn(className, saved && 'sl-saved')}
        aria-label={sk.card.save}
        aria-pressed={saved}
        onClick={() => {
          setDone(null)
          setError(null)
          setOpen(true)
          load()
        }}
      >
        <Icon name="srdce" size={22} />
        {label ? <span className="det-gbtn-label">{label}</span> : null}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={sk.lists.saveTitle}>
        {done ? (
          <>
            <div>
              <p className="mx-eyebrow" style={{ color: 'var(--smrek)' }}>
                {sk.lists.savedEyebrow}
              </p>
              <SheetTitle className="mx-h2">{sk.lists.savedTitle(done.name)}</SheetTitle>
            </div>
            <p className="mx-body text-ink">{sk.lists.savedBody}</p>
            <ButtonLink variant="primary" href={`/ucet/zoznamy/${done.id}`} className="w-full" style={{ height: 52 }}>
              {sk.lists.openList}
            </ButtonLink>
            <Button variant="ghost" className="w-full" onClick={() => setOpen(false)}>
              {sk.lists.keepBrowsing}
            </Button>
          </>
        ) : (
          <>
            <div>
              <SheetTitle className="mx-h2">{sk.lists.saveTitle}</SheetTitle>
              <p className="mx-small mt-1">
                {hotelName}, {place}
              </p>
            </div>
            <div role="group" aria-label={sk.lists.pickGroup} className="flex flex-col gap-2" aria-busy={lists === null}>
              {(lists ?? []).map((l) => {
                const inList = l.hotelSlugs.includes(hotelSlug)
                return (
                  <button key={l.id} type="button" className="sl-opt" aria-pressed={choice === l.id} onClick={() => setChoice(l.id)}>
                    <span className="sl-radio" aria-hidden="true" />
                    <span>
                      <b>{l.name}</b>
                      <small>{inList ? '✓ ' + sk.lists.savedEyebrow : `${l.count} ${l.count === 1 ? 'hotel' : l.count <= 4 && l.count > 1 ? 'hotely' : 'hotelov'}`} · {l.shared ? sk.lists.sharedLink : sk.lists.onlyYou}</small>
                    </span>
                  </button>
                )
              })}
              {canCreate ? (
                <button type="button" className="sl-opt" aria-pressed={choice === 'new'} onClick={() => setChoice('new')}>
                  <span className="sl-radio" aria-hidden="true" />
                  <span>
                    <b>{sk.lists.newList}</b>
                    <small>{sk.lists.newListHint}</small>
                  </span>
                </button>
              ) : lists !== null ? (
                <p className="ui-hint">{sk.lists.limitHint}</p>
              ) : null}
            </div>
            {choice === 'new' && canCreate ? (
              <div>
                <label className="auth-label" htmlFor={`sl-name-${hotelSlug}`}>
                  {sk.lists.nameLabel}
                </label>
                <input
                  className="auth-input"
                  id={`sl-name-${hotelSlug}`}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={sk.lists.namePlaceholder}
                />
              </div>
            ) : null}
            {error ? (
              <p className="auth-err" role="alert">
                {error}
              </p>
            ) : null}
            {choice !== 'new' && lists?.find((l) => l.id === choice)?.hotelSlugs.includes(hotelSlug) ? (
              <Button
                variant="secondary"
                className="w-full"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await removeFromList({ listId: choice, hotelSlug })
                    const refreshed = await myListsForSave()
                    if (refreshed.ok) setLists(refreshed.lists)
                  })
                }
              >
                {sk.lists.removeFrom(lists?.find((l) => l.id === choice)?.name ?? '')}
              </Button>
            ) : (
              <Button
                variant="primary"
                className="w-full"
                style={{ height: 52 }}
                disabled={pending || lists === null || (choice === 'new' && !name.trim())}
                onClick={confirm}
              >
                {sk.lists.save}
              </Button>
            )}
          </>
        )}
      </Sheet>
    </>
  )
}
