// Claiming a hotel profile (brief §13): automatic when the signed-in e-mail
// (already proven by the magic link) is on the hotel website's domain,
// otherwise an editor verifies by phone and approves manually.

const FREE_MAIL = new Set(['gmail.com', 'googlemail.com', 'seznam.cz', 'azet.sk', 'centrum.sk', 'zoznam.sk', 'post.sk', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'me.com', 'atlas.sk', 'email.cz'])

function bare(host: string): string {
  return host.trim().toLowerCase().replace(/\.$/, '').replace(/^www\./, '')
}

export function websiteHost(website: string | null | undefined): string | null {
  if (!website) return null
  try {
    return bare(new URL(website.includes('://') ? website : `https://${website}`).hostname)
  } catch {
    return null
  }
}

export function emailDomain(email: string | null | undefined): string | null {
  const at = email?.lastIndexOf('@') ?? -1
  return email && at > 0 ? bare(email.slice(at + 1)) : null
}

/** e-mail @hotelchopok.sk (or a subdomain) claims www.hotelchopok.sk; free mailboxes never do. */
export function emailMatchesWebsite(email: string | null | undefined, website: string | null | undefined): boolean {
  const domain = emailDomain(email)
  const host = websiteHost(website)
  if (!domain || !host || FREE_MAIL.has(domain) || FREE_MAIL.has(host)) return false
  return domain === host || domain.endsWith(`.${host}`) || host.endsWith(`.${domain}`)
}
