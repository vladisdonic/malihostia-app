import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { getViewer, requireUser } from '@/lib/auth/session'
import { hotelCount } from '@/lib/format/sk'
import { getMyList } from '@/lib/lists/queries'
import { ListCollage } from '@/components/lists/ListCollage'
import { ListItemCard } from '@/components/lists/ListItemCard'
import { ShareList } from '@/components/lists/ShareList'
import { ButtonLink } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Zoznam', robots: { index: false, follow: false } }

export default async function ListPage({ params }: PageProps<'/ucet/zoznamy/[id]'>) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const user = await requireUser(`/ucet/zoznamy/${id}`)
  const [list, viewer] = await Promise.all([getMyList(user.id, id), getViewer()])
  if (!list) notFound()

  const names = new Map(list.members.map((m) => [m.userId, m.name ?? 'Rodič']))
  const others = list.members.filter((m) => m.userId !== user.id)
  const shared = others.length
    ? sk.lists.sharedWith(others.map((m) => m.name ?? 'rodičom').join(', '))
    : list.shareToken
      ? sk.lists.sharedLink
      : sk.lists.onlyYou

  return (
    <div className="ls">
      <div className="mt-2 flex items-center gap-2.5">
        <Link className="auth-round" href="/ucet/zoznamy" aria-label={sk.lists.back}>
          <Icon name="sipkaVlavo" size={22} />
        </Link>
        <span className="mx-small">{sk.lists.title}</span>
      </div>
      <ListCollage hotels={list.items.map((i) => i.hotel)} height={200} />
      <div className="flex flex-col gap-1.5">
        <h1 className="mx-h1">{list.name}</h1>
        <p className="mx-small">{hotelCount(list.items.length)}</p>
        <span className="ls-people">
          {list.members.slice(0, 3).map((m) => (
            <span key={m.userId} className="ls-av" aria-hidden="true">
              {(m.name ?? '?').charAt(0).toUpperCase()}
            </span>
          ))}
          <span className="mx-small">{shared}</span>
        </span>
      </div>
      <div className="ls-actions">
        {list.isOwner ? <ShareList listId={list.id} name={list.name} premium={!!viewer?.premium} initialToken={list.shareToken} /> : null}
        {list.items.length >= 2 ? (
          <Link
            className={`ls-tbtn${viewer?.premium ? '' : ' is-locked'}`}
            href={viewer?.premium ? `/porovnanie?h=${list.items.slice(0, 4).map((i) => i.hotel.slug).join(',')}` : '/premium'}
          >
            <Icon name={viewer?.premium ? 'filtre' : 'zamok'} size={18} />
            {sk.lists.compare}
            {viewer?.premium ? null : <span className="ls-tag">Premium</span>}
          </Link>
        ) : null}
      </div>
      {list.items.length === 0 ? (
        <div className="ls-empty">
          <p className="mx-body">{sk.lists.emptyList}</p>
          <ButtonLink variant="primary" href="/hladat">
            {sk.lists.searchHotels}
          </ButtonLink>
        </div>
      ) : (
        <div className="ls-grid flex flex-col gap-3">
          {list.items.map((i) => (
            <ListItemCard
              key={i.id}
              listId={list.id}
              itemId={i.id}
              hotel={i.hotel}
              note={i.note}
              votedByMe={i.votes.includes(user.id)}
              otherVoters={i.votes.filter((v) => v !== user.id).map((v) => names.get(v) ?? 'Rodič')}
              editable
            />
          ))}
        </div>
      )}
    </div>
  )
}
