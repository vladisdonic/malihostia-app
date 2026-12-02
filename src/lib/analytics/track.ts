import { track as vercelTrack } from '@vercel/analytics'
import { publicEnv } from '@/lib/env'
import type { EventProps, ProductEvent } from './product-events'

declare global {
  interface Window {
    plausible?: ((event: string, options?: { props?: EventProps }) => void) & { q?: unknown[] }
  }
}

/** Browser-side product event. Never throws; a no-op when analytics is off. */
export function track(event: ProductEvent, props?: EventProps): void {
  try {
    if (publicEnv.NEXT_PUBLIC_ANALYTICS === 'vercel') vercelTrack(event, props)
    else if (publicEnv.NEXT_PUBLIC_ANALYTICS === 'plausible') window.plausible?.(event, props ? { props } : undefined)
  } catch {
    // Analytics must never break the product.
  }
}
