import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/auth/session'

// Lets static (ISR) pages personalise on the client without making the page
// itself dynamic. Never cached: it depends on the session cookie.
export const dynamic = 'force-dynamic'

export async function GET() {
  const viewer = await getViewer()
  return NextResponse.json(
    viewer
      ? {
          signedIn: true,
          premium: viewer.premium,
          premiumUntil: viewer.premiumUntil,
          premiumSource: viewer.premiumSource,
          cancelScheduled: viewer.cancelScheduled,
          onboarded: viewer.onboarded,
          displayName: viewer.displayName,
          children: viewer.children.map((c) => ({ birthYear: c.birthYear, birthMonth: c.birthMonth })),
        }
      : { signedIn: false },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
