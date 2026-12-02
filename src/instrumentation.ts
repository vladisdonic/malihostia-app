import * as Sentry from '@sentry/nextjs'

export async function register() {
  const dsn = process.env.SENTRY_DSN
  // Without a DSN Sentry stays uninitialised and every capture is a no-op.
  if (!dsn) return

  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? 'development',
    tracesSampleRate: 0.1,
  })
}

export const onRequestError = Sentry.captureRequestError
