import * as Sentry from '@sentry/nextjs'

const LABEL_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export interface CaptureErrorOptions {
  /** Pseudonymous user id only — never e-mail or name (GDPR). */
  userId?: string
}

/**
 * Reports a caught error and waits for delivery. Serverless functions are
 * frozen right after they return, so the flush must be awaited.
 */
export async function captureError(
  err: unknown,
  label: string,
  extra?: Record<string, unknown>,
  options?: CaptureErrorOptions,
): Promise<void> {
  if (!LABEL_PATTERN.test(label)) {
    throw new Error(`captureError label must be kebab-case, got "${label}"`)
  }

  Sentry.withScope((scope) => {
    scope.setTag('context', label)
    if (extra) scope.setExtras(extra)
    if (options?.userId) scope.setUser({ id: options.userId })
    Sentry.captureException(err)
  })

  if (process.env.NODE_ENV !== 'production') {
    console.error(`[${label}]`, err, extra ?? '')
  }

  await Sentry.flush(2000)
}
