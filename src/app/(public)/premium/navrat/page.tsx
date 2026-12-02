import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { getUser } from '@/lib/auth/session'
import { syncCheckoutSession } from '@/lib/billing/store'
import { formatDate, slovakDate } from '@/lib/format/sk'
import { safeRedirect } from '@/lib/security/safe-redirect'
import { captureError } from '@/lib/sentry/capture-error'
import { ButtonLink } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'

// Landing page when Checkout had to leave the site (bank redirect, 3-D Secure
// app). Applies the result right away, like the in-sheet flow.

export const metadata: Metadata = { title: sk.premiumPage.returnTitle, robots: { index: false, follow: false } }

const querySchema = z.object({
  session_id: z.string().regex(/^cs_(test|live)_[A-Za-z0-9]+$/),
  dalej: z.string().optional(),
})

export default async function CheckoutReturnPage({ searchParams }: PageProps<'/premium/navrat'>) {
  const raw = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]))
  const parsed = querySchema.safeParse(raw)
  const next = safeRedirect(typeof raw.dalej === 'string' ? raw.dalej : null, '/')
  if (!parsed.success) redirect('/premium')

  const user = await getUser()
  if (!user) redirect(`/prihlasenie?dalej=${encodeURIComponent(`/premium/navrat?session_id=${parsed.data.session_id}&dalej=${encodeURIComponent(next)}`)}`)

  let result: Awaited<ReturnType<typeof syncCheckoutSession>> | null = null
  try {
    result = await syncCheckoutSession(parsed.data.session_id, user.id)
  } catch (err) {
    await captureError(err, 'stripe-checkout-return', {}, { userId: user.id })
  }

  const done = result?.state === 'complete' && result.premium
  return (
    <div className="ls">
      <div className="pm-step pm-done mt-10" role="status">
        {done ? (
          <>
            <span className="pm-done-ic">
              <Icon name="check" size={32} />
            </span>
            <h1 className="mx-h2">{sk.paywall.doneTitle}</h1>
            {result?.state === 'complete' && result.periodEnd ? (
              <p className="mx-body text-ink">{sk.paywall.doneUntil(formatDate(slovakDate(result.periodEnd)))}</p>
            ) : null}
            <p className="mx-small">{sk.paywall.returnText.page}</p>
            <ButtonLink variant="secondary" href={next}>
              {sk.paywall.continue}
            </ButtonLink>
          </>
        ) : (
          <>
            <h1 className="mx-h2">{sk.premiumPage.returnTitle}</h1>
            <p className="mx-body text-ink">{result?.state === 'open' || result === null ? sk.premiumPage.returnPending : sk.premiumPage.returnFailed}</p>
            <ButtonLink variant="premium" href={`/premium?kupit=1&dalej=${encodeURIComponent(next)}`}>
              {sk.premiumPage.tryAgain}
            </ButtonLink>
            <ButtonLink variant="ghost" href={next}>
              {sk.premiumPage.returnBack}
            </ButtonLink>
          </>
        )}
      </div>
    </div>
  )
}
