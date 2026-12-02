'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { sk } from '@/copy/sk'
import { removeFromList, saveNote, toggleVote } from '@/app/(public)/ucet/zoznamy/actions'
import type { HotelSummary } from '@/lib/catalog/queries'
import { hotelPlace } from '@/lib/catalog/view'
import { AGE_BANDS } from '@/lib/domain/types'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { HotelThumb } from '@/components/media/HotelThumb'

export function ListItemCard({
  listId,
  itemId,
  hotel,
  note,
  votedByMe,
  otherVoters,
  editable,
}: {
  listId: string
  itemId: string
  hotel: HotelSummary
  note: string | null
  votedByMe: boolean
  otherVoters: string[]
  editable: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(note ?? '')
  const [voted, setVoted] = useState(votedByMe)
  const [pending, start] = useTransition()

  return (
    <article className="ls-item">
      <div className="ls-item-top">
        <span className="ls-ph">
          <HotelThumb hotel={hotel} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="ls-iname">
            <Link href={`/hotel/${hotel.slug}`}>{hotel.name}</Link>
          </h2>
          <p className="mx-small">{hotelPlace(hotel)}</p>
          <span className="ls-sc">
            {AGE_BANDS.map((b) => (
              <span key={b} className={`mh-band-${sk.ageBands[b].token}`}>
                <i />
                {sk.ageBands[b].label} · {hotel.scores[b].score ?? '–'}
              </span>
            ))}
          </span>
        </div>
      </div>

      {editing ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="ui-hint">{sk.lists.noteLabel}</span>
            <textarea className="ls-ta" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <Button
            variant="secondary"
            size="sm"
            className="w-fit"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await saveNote({ itemId, note: text })
                if (res.ok) setEditing(false)
              })
            }
          >
            {sk.lists.saveNote}
          </Button>
        </div>
      ) : text ? (
        <p className="ls-note">
          <Icon name="zoznam" size={18} />
          <span>{text}</span>
          {editable ? (
            <button className="ls-notebtn" type="button" onClick={() => setEditing(true)}>
              {sk.lists.editNote}
            </button>
          ) : null}
        </p>
      ) : null}

      <div className="ls-thumbs">
        {editable ? (
          <button
            className="ls-thumb"
            type="button"
            aria-pressed={voted}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await toggleVote({ itemId })
                if (res.ok) setVoted(res.voted)
              })
            }
          >
            <Icon name="check" size={18} />
            {voted ? sk.lists.liked : sk.lists.like}
          </button>
        ) : null}
        {otherVoters.map((name) => (
          <span key={name} className="ls-partner">
            <span className="ls-av" aria-hidden="true">
              {name.charAt(0).toUpperCase()}
            </span>
            {sk.lists.partnerLiked(name)}
          </span>
        ))}
        {editable && !text && !editing ? (
          <button className="ls-notebtn" type="button" onClick={() => setEditing(true)} style={{ marginLeft: 0 }}>
            {sk.lists.addNote}
          </button>
        ) : null}
        {editable ? (
          <button
            className="ls-notebtn"
            type="button"
            disabled={pending}
            onClick={() => start(async () => void (await removeFromList({ listId, hotelSlug: hotel.slug })))}
          >
            {sk.lists.remove}
          </button>
        ) : null}
      </div>
    </article>
  )
}
