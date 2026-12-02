import type { Metadata } from 'next'
import { sk } from '@/copy/sk'
import { hotelCount } from '@/lib/format/sk'
import { getSharedList } from '@/lib/lists/queries'
import { JoinList } from '@/components/lists/JoinList'
import { ListCollage } from '@/components/lists/ListCollage'
import { ListItemCard } from '@/components/lists/ListItemCard'

// Shared lists are private links: never indexed, never cached.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Zdieľaný zoznam', robots: { index: false, follow: false } }

export default async function SharedListPage({ params }: PageProps<'/z/[token]'>) {
  const { token } = await params
  const list = await getSharedList(token)
  if (!list) {
    return (
      <div className="ls">
        <h1 className="mx-h1 mt-7">{sk.lists.notFound}</h1>
      </div>
    )
  }
  return (
    <div className="ls">
      <p className="mx-eyebrow mt-7">{sk.lists.sharedPageEyebrow(list.ownerName)}</p>
      <ListCollage hotels={list.items.map((i) => i.hotel)} height={200} />
      <div className="flex flex-col gap-1.5">
        <h1 className="mx-h1">{list.name}</h1>
        <p className="mx-small">{hotelCount(list.items.length)}</p>
      </div>
      <JoinList token={token} />
      <div className="ls-grid flex flex-col gap-3">
        {list.items.map((i) => (
          <ListItemCard
            key={i.id}
            listId={list.id}
            itemId={i.id}
            hotel={i.hotel}
            note={i.note}
            votedByMe={false}
            otherVoters={[]}
            editable={false}
          />
        ))}
      </div>
    </div>
  )
}
