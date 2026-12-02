import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Refreshes the Supabase session cookie and keeps signed-out visitors out of
// account areas. Runs only on account/auth routes, so public catalogue pages
// stay static (ISR). Real authorisation is RLS + server checks, not this.

const PROTECTED = ['/ucet', '/hotelier', '/admin', '/recenzia']

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return response

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options)
      },
    },
  })

  const { data } = await supabase.auth.getClaims()
  const path = request.nextUrl.pathname
  if (!data?.claims && PROTECTED.some((p) => path === p || path.startsWith(`${p}/`))) {
    const login = request.nextUrl.clone()
    login.pathname = '/prihlasenie'
    login.search = `?dalej=${encodeURIComponent(path + request.nextUrl.search)}`
    return NextResponse.redirect(login)
  }
  return response
}

export const config = {
  matcher: [
    '/ucet/:path*',
    '/hotelier/:path*',
    '/admin/:path*',
    '/api/me',
    '/api/lists/:path*',
    '/api/stripe/:path*',
    '/api/hotels/:path*',
    '/zoznam/:path*',
    '/porovnanie',
    '/premium/navrat',
    '/recenzia/:path*',
  ],
}
