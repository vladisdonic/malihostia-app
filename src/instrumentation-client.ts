// Browser error reporting. The Sentry SDK (~130 kB) is loaded only when a DSN
// is configured and only after the page has loaded, so it never competes
// with the first render (Core Web Vitals, brief §16).

type SentryModule = typeof import('@sentry/nextjs')

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
let sentry: SentryModule | undefined

function load() {
  void import('@sentry/nextjs').then((Sentry) => {
    Sentry.init({
      dsn,
      environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? 'development',
      tracesSampleRate: 0.1,
    })
    sentry = Sentry
  })
}

if (dsn && typeof window !== 'undefined') {
  const start = () => ('requestIdleCallback' in window ? window.requestIdleCallback(load, { timeout: 4000 }) : setTimeout(load, 1500))
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start, { once: true })
}

export function onRouterTransitionStart(...args: Parameters<SentryModule['captureRouterTransitionStart']>) {
  sentry?.captureRouterTransitionStart(...args)
}
