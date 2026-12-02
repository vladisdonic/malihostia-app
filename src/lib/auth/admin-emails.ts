// ADMIN_EMAILS ("a@x.sk, b@y.sk") grants the admin role on sign-in, so the
// first editor can get in without touching the database by hand.

export function parseAdminEmails(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? '')
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes('@')),
  )
}

export function isAdminEmail(email: string | null | undefined, raw: string | undefined): boolean {
  return !!email && parseAdminEmails(raw).has(email.trim().toLowerCase())
}
