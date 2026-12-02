import 'server-only'
import { render } from '@react-email/render'
import type { ReactElement } from 'react'
import { Resend } from 'resend'
import { serverEnv } from '@/lib/env.server'

// Transactional e-mail. Production sends through Resend; local development
// without a Resend key delivers to Mailpit (started by `supabase start`), so
// flows can be checked end to end; otherwise the message is only logged.

export interface OutgoingEmail {
  to: string
  subject: string
  react: ReactElement
}

export type SendResult = { delivered: true; via: 'resend' | 'mailpit' } | { delivered: false; via: 'log' }

let resend: Resend | undefined

export async function sendEmail(message: OutgoingEmail): Promise<SendResult> {
  const env = serverEnv()
  const [html, text] = await Promise.all([render(message.react), render(message.react, { plainText: true })])
  const from = env.RESEND_FROM_EMAIL ?? 'Malí hostia <noreply@malihostia.sk>'

  if (env.RESEND_API_KEY) {
    resend ??= new Resend(env.RESEND_API_KEY)
    const { error } = await resend.emails.send({ from, to: message.to, subject: message.subject, html, text })
    if (error) throw new Error(`resend: ${error.name}: ${error.message}`)
    return { delivered: true, via: 'resend' }
  }

  if (env.MAILPIT_URL && env.VERCEL_ENV === undefined) {
    const res = await fetch(new URL('/api/v1/send', env.MAILPIT_URL), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        From: { Email: from.replace(/^.*<(.+)>$/, '$1'), Name: 'Malí hostia' },
        To: [{ Email: message.to }],
        Subject: message.subject,
        HTML: html,
        Text: text,
      }),
    })
    if (!res.ok) throw new Error(`mailpit: ${res.status}`)
    return { delivered: true, via: 'mailpit' }
  }

  console.info(`[email] not configured, skipped "${message.subject}"`)
  return { delivered: false, via: 'log' }
}
