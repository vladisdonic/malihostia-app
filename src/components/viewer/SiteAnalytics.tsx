import Script from 'next/script'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { publicEnv } from '@/lib/env'
import { analyticsUrl, TOKEN_PATHS } from '@/lib/analytics/product-events'

// Cookieless analytics (brief §17), no consent banner needed. Query strings
// are dropped before sending (search URLs contain the children's ages), and
// so are link tokens in private paths (/z/, /dotaznik/).

export function SiteAnalytics() {
  if (publicEnv.NEXT_PUBLIC_ANALYTICS === 'vercel') {
    return (
      <>
        <Analytics beforeSend={(e) => ({ ...e, url: analyticsUrl(e.url) })} />
        <SpeedInsights beforeSend={(e) => ({ ...e, url: analyticsUrl(e.url) })} />
      </>
    )
  }
  if (publicEnv.NEXT_PUBLIC_ANALYTICS === 'plausible' && publicEnv.NEXT_PUBLIC_PLAUSIBLE_DOMAIN) {
    return (
      <>
        <Script id="plausible-queue" strategy="afterInteractive">
          {'window.plausible=window.plausible||function(){(window.plausible.q=window.plausible.q||[]).push(arguments)}'}
        </Script>
        <Script
          defer
          data-domain={publicEnv.NEXT_PUBLIC_PLAUSIBLE_DOMAIN}
          data-exclude={TOKEN_PATHS.map((p) => `${p}**`).join(', ')}
          src="https://plausible.io/js/script.exclusions.js"
          strategy="afterInteractive"
        />
      </>
    )
  }
  return null
}
