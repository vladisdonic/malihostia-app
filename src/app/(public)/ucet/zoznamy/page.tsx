import type { Metadata } from 'next'
import Link from 'next/link'
import { sk } from '@/copy/sk'
import { requireUser } from '@/lib/auth/session'
import { hotelCount } from '@/lib/format/sk'
import { getMyLists } from '@/lib/lists/queries'
import { ListCollage } from '@/components/lists/ListCollage'
import { ButtonLink } from '@/components/ui/Button'

export const metadata: Metadata = { title: 'Moje zoznamy', robots: { index: false, follow: false } }

export default async function ListsPage() {
  const user = await requireUser('/ucet/zoznamy')
  const lists = await getMyLists(user.id)

  return (
    <div className="ls">
      <h1 className="mx-display mt-7">{sk.lists.title}</h1>
      {lists.length ? (
        <div className="ls-grid flex flex-col gap-4">
          {lists.map((l) => {
            const others = l.members.filter((m) => m.userId !== user.id)
            const shared = others.length
              ? sk.lists.sharedWith(others.map((m) => m.name ?? 'rodičom').join(', '))
              : l.shareToken
                ? sk.lists.sharedLink
                : sk.lists.onlyYou
            return (
              <Link key={l.id} className="ls-card" href={`/ucet/zoznamy/${l.id}`}>
                <ListCollage hotels={l.items.map((i) => i.hotel)} />
                <span className="ls-card-body">
                  <span className="ls-name">{l.name}</span>
                  <span className="mx-small">{hotelCount(l.items.length)}</span>
                  <span className="ls-people mt-1">
                    {l.members.slice(0, 3).map((m) => (
                      <span key={m.userId} className="ls-av" aria-hidden="true">
                        {(m.name ?? '?').charAt(0).toUpperCase()}
                      </span>
                    ))}
                    <span className="mx-small">{shared}</span>
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      ) : (
        <div className="ls-empty">
          <svg viewBox="0 0 200 140" width="200" height="140" role="img" aria-label="Ilustrácia: kufor so srdiečkom">
            <rect className="auth-ill-line" x="40" y="40" width="120" height="84" rx="12" />
            <path className="auth-ill-line" d="M80 40V28h40v12M40 70h120" />
            <path className="auth-ill-acc" d="M100 92c-5-8-18-5-15 5 3 7 15 13 15 13s12-6 15-13c3-10-10-13-15-5Z" />
          </svg>
          <h2 className="mx-h1">{sk.lists.emptyTitle}</h2>
          <p className="mx-body">{sk.lists.emptyBody}</p>
          <ButtonLink variant="primary" href="/hladat">
            {sk.lists.explore}
          </ButtonLink>
        </div>
      )}
    </div>
  )
}
