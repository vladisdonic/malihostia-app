import { Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from '@react-email/components'
import { sk } from '@/copy/sk'
import { emailTheme as t } from '../theme'

export interface BillingEmailProps {
  preview: string
  heading: string
  paragraphs: readonly string[]
  cta: { label: string; href: string }
  /** Small heading above the title; defaults to the Premium one. */
  eyebrow?: string
  /** Why the recipient gets this e-mail; defaults to the Premium note. */
  why?: string
  /** Opt-out link for e-mails sent without an account (hotel questionnaires). */
  unsubscribe?: { label: string; href: string }
}

export function BillingEmail({ preview, heading, paragraphs, cta, eyebrow = 'Malí hostia · Premium', why = sk.email.why, unsubscribe }: BillingEmailProps) {
  return (
    <Html lang="sk">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ margin: 0, padding: '24px 12px', background: t.canvas, fontFamily: t.fontSans, color: t.ink }}>
        <Container style={{ maxWidth: 520, margin: '0 auto', background: t.surface, border: `1px solid ${t.line}`, borderRadius: 24, padding: 28 }}>
          <Text style={{ margin: 0, fontSize: 13, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: t.vres }}>
            {eyebrow}
          </Text>
          <Heading as="h1" style={{ margin: '12px 0 16px', fontFamily: t.fontDisplay, fontSize: 28, lineHeight: '34px', fontWeight: 540 }}>
            {heading}
          </Heading>
          {paragraphs.map((p) => (
            <Text key={p} style={{ margin: '0 0 14px', fontSize: 16, lineHeight: '24px' }}>
              {p}
            </Text>
          ))}
          <Section style={{ margin: '24px 0 8px' }}>
            <Button
              href={cta.href}
              style={{ background: t.smrek, color: t.onSmrek, borderRadius: 9999, padding: '14px 22px', fontSize: 16, fontWeight: 650, textDecoration: 'none' }}
            >
              {cta.label}
            </Button>
          </Section>
          <Hr style={{ borderColor: t.line, margin: '24px 0 16px' }} />
          <Text style={{ margin: 0, fontSize: 13, lineHeight: '18px', color: t.inkSecondary }}>{why}</Text>
          {unsubscribe ? (
            <Text style={{ margin: '6px 0 0', fontSize: 13, lineHeight: '18px' }}>
              <Link href={unsubscribe.href} style={{ color: t.inkSecondary, textDecoration: 'underline' }}>
                {unsubscribe.label}
              </Link>
            </Text>
          ) : null}
          <Text style={{ margin: '6px 0 0', fontSize: 13, lineHeight: '18px', color: t.inkSecondary }}>{sk.email.footer}</Text>
        </Container>
      </Body>
    </Html>
  )
}
