import 'server-only'
import { track as vercelTrack } from '@vercel/analytics/server'
import { publicEnv } from '@/lib/env'
import { captureError } from '@/lib/sentry/capture-error'
import type { EventProps, ProductEvent } from './product-events'

/**
 * Server-side product event (webhook, redirects, server actions). Never
 * throws. Plausible gets the site URL only, without the visitor's IP.
 */
export async function trackServer(event: ProductEvent, props?: EventProps | null, path = '/'): Promise<void> {
  try {
    if (publicEnv.NEXT_PUBLIC_ANALYTICS === 'vercel') {
      await vercelTrack(event, props ?? undefined)
    } else if (publicEnv.NEXT_PUBLIC_ANALYTICS === 'plausible' && publicEnv.NEXT_PUBLIC_PLAUSIBLE_DOMAIN) {
      await fetch('https://plausible.io/api/event', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': 'malihostia-server' },
        body: JSON.stringify({ name: event, domain: publicEnv.NEXT_PUBLIC_PLAUSIBLE_DOMAIN, url: new URL(path, publicEnv.NEXT_PUBLIC_SITE_URL).toString(), props: props ?? undefined }),
        signal: AbortSignal.timeout(2000),
      })
    }
  } catch (err) {
    await captureError(err, 'analytics-track-server', { event })
  }
}
