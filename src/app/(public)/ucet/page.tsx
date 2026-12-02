import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { sk } from '@/copy/sk'
import { signOut } from '@/app/(auth)/prihlasenie/actions'
import { setReviewInvites } from './actions'
import { rewardProgress } from '@/lib/reviews/reward'
import { createClient } from '@/lib/supabase/server'
import { getViewer, type Viewer } from '@/lib/auth/session'
import { ageBandForAge, ageOnDate } from '@/lib/domain/age'
import { ageWord, formatDate, slovakDate } from '@/lib/format/sk'
import { DeleteAccount } from '@/components/account/DeleteAccount'
import { ButtonLink } from '@/components/ui/Button'

export const metadata: Metadata = { title: 'Profil', robots: { index: false, follow: false } }

function premiumText(v: Viewer): string {
  if (!v.premium) return sk.account.premiumNo
  if (!v.premiumUntil) return sk.account.premiumActive(null)
  const until = formatDate(slovakDate(v.premiumUntil))
  if (v.premiumSource === 'grant') return sk.account.premiumGrant(until)
  return v.cancelScheduled ? sk.account.premiumEnds(until) : sk.account.premiumRenews(until)
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

export default async function AccountPage({ searchParams }: PageProps<'/ucet'>) {
  const portalFailed = (await searchParams).predplatne === 'chyba'
  const viewer = await getViewer()
  if (!viewer) redirect('/prihlasenie?dalej=%2Fucet')
  if (!viewer.onboarded) redirect('/ucet/onboarding?dalej=%2Fucet')
  const supabase = await createClient()
  const [{ data: reviewRows }, { data: profileRow }] = await Promise.all([
    supabase.from('reviews').select('id, status, created_at, hotels(name, slug)').eq('user_id', viewer.id).order('created_at', { ascending: false }),
    supabase.from('profiles').select('marketing_consent').eq('user_id', viewer.id).maybeSingle(),
  ])
  const myReviews = reviewRows ?? []
  const marketingConsent = profileRow?.marketing_consent === true

  return (
    <div className="ls">
      <h1 className="mx-display mt-7">{sk.account.title}</h1>
      <p className="mx-small">
        {sk.account.email}: {viewer.email}
      </p>

      <section className="mx-card" aria-labelledby="acc-family">
        <h2 id="acc-family" className="mx-h3">
          {sk.account.family}
        </h2>
        {viewer.children.length ? (
          <div className="auth-mine">
            {viewer.children.map((c) => {
              const age = ageOnDate(c, today()) ?? 0
              const band = ageBandForAge(age)
              return (
                <span key={c.id} className={`det-kid mh-band-${sk.ageBands[band].token}`}>
                  <i aria-hidden="true" />
                  {age} {ageWord(age)} · {sk.ageBands[band].label}
                </span>
              )
            })}
          </div>
        ) : (
          <p className="mx-body">{sk.account.noKids}</p>
        )}
        {viewer.homeCity ? <p className="mx-small">{sk.account.homeCity(viewer.homeCity)}</p> : null}
        <ButtonLink variant="secondary" href="/ucet/onboarding?dalej=%2Fucet" className="w-fit">
          {sk.account.editFamily}
        </ButtonLink>
      </section>

      <section
        className="mx-card"
        aria-labelledby="acc-premium"
        data-testid="account-premium"
        style={viewer.premium ? undefined : { background: 'var(--vres-soft)', borderColor: 'transparent' }}
      >
        <h2 id="acc-premium" className="mx-h3">
          {sk.account.premium}
        </h2>
        <p className="mx-body text-ink">{premiumText(viewer)}</p>
        {viewer.premiumSource === 'subscription' || (viewer.hasBillingHistory && !viewer.premium) ? (
          <form action="/api/stripe/portal" method="post" className="flex flex-col gap-1.5">
            <button className="mh-btn mh-btn-secondary w-fit" type="submit">
              {sk.account.manageSubscription}
            </button>
            <span className="mx-small">{sk.account.manageHint}</span>
          </form>
        ) : null}
        {portalFailed ? (
          <p className="auth-err" role="alert">
            {sk.account.portalError}
          </p>
        ) : null}
        {viewer.premium ? null : (
          <ButtonLink variant="premium" href="/premium?dalej=%2Fucet" className="w-fit">
            {sk.paywall.cta}
          </ButtonLink>
        )}
      </section>

      <section className="mx-card" aria-labelledby="acc-reviews" data-testid="account-reviews">
        <h2 id="acc-reviews" className="mx-h3">
          {sk.account.reviews}
        </h2>
        {myReviews.length ? (
          <ul className="adm-list" style={{ paddingLeft: 0, listStyle: 'none' }}>
            {myReviews.map((r) => {
              const hotel = r.hotels as unknown as { name: string; slug: string } | null
              return (
                <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2">
                  {hotel ? (
                    <Link className="mx-link" href={`/hotel/${hotel.slug}`}>
                      {hotel.name}
                    </Link>
                  ) : null}
                  <span className="mx-small">{sk.review.status[r.status as keyof typeof sk.review.status]}</span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mx-body">{sk.account.reviewsEmpty}</p>
        )}
        <p className="mx-small">{sk.account.reward(rewardProgress(myReviews.filter((r) => r.status === 'published').length).done)}</p>
        <form action={setReviewInvites} className="flex flex-col gap-2">
          <label className="rv-check">
            <input type="checkbox" name="invites" defaultChecked={marketingConsent} />
            <span>{sk.account.invites}</span>
          </label>
          <button className="mh-btn mh-btn-secondary mh-btn-sm w-fit" type="submit">
            {sk.account.invitesSave}
          </button>
        </form>
      </section>

      <Link className="mx-link" href="/ucet/zoznamy">
        {sk.account.lists}
      </Link>

      <form action={signOut}>
        <button className="mh-btn mh-btn-secondary" type="submit">
          {sk.auth.signOut}
        </button>
      </form>

      <section className="mx-card mt-6" aria-labelledby="acc-delete">
        <h2 id="acc-delete" className="mx-h3">
          {sk.account.deleteTitle}
        </h2>
        <p className="mx-body">{sk.account.deleteBody}</p>
        {viewer.premiumSource === 'subscription' ? <p className="mx-body text-ink">{sk.account.deletePremium}</p> : null}
        <DeleteAccount />
      </section>
    </div>
  )
}
