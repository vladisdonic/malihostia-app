import 'server-only'
import { publicEnv } from '@/lib/env'
import { serverEnv } from '@/lib/env.server'

/**
 * Search engines may index the site only on the production deployment of
 * the real domain. Previews, local builds and the *.vercel.app production
 * alias used for testing (demo catalogue) stay closed.
 */
export function siteIndexable(): boolean {
  if (serverEnv().VERCEL_ENV !== 'production') return false
  try {
    return !new URL(publicEnv.NEXT_PUBLIC_SITE_URL).hostname.endsWith('.vercel.app')
  } catch {
    return false
  }
}
