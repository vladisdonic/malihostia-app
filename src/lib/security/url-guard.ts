import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

// SSRF guard for server-side fetches of user-supplied URLs (admin AI
// extraction). Only public http(s) hosts; every address a name resolves to
// must be public, and the check is repeated for every redirect hop.

const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.intranet', '.lan', '.home', '.corp', '.consul', '.cluster.local', '.svc']

function ipv4ToInt(ip: string): number {
  return ip.split('.').reduce((n, part) => (n << 8) + Number(part), 0) >>> 0
}

const V4_BLOCKED: [string, number][] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
]

export function isPublicIp(ip: string): boolean {
  const version = isIP(ip)
  if (version === 4) {
    const n = ipv4ToInt(ip)
    return !V4_BLOCKED.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0
      return (n & mask) === (ipv4ToInt(base) & mask)
    })
  }
  if (version === 6) {
    const lower = ip.toLowerCase()
    // IPv4-mapped (::ffff:a.b.c.d) is judged by the embedded IPv4 address.
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower)
    if (mapped) return isPublicIp(mapped[1])
    if (lower === '::' || lower === '::1') return false
    const first = parseInt(lower.split(':')[0] || '0', 16)
    if ((first & 0xfe00) === 0xfc00) return false // fc00::/7 unique local
    if ((first & 0xffc0) === 0xfe80) return false // fe80::/10 link-local
    if ((first & 0xff00) === 0xff00) return false // ff00::/8 multicast
    if (lower.startsWith('2001:db8')) return false // documentation
    if (lower.startsWith('64:ff9b')) return false // NAT64 can reach private v4
    return true
  }
  return false
}

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: 'invalid' | 'protocol' | 'credentials' | 'port' | 'host' | 'private' | 'dns' }

/** Syntax-only check (no DNS): protocol, credentials, port and host name. */
export function checkUrlSyntax(raw: string): UrlCheck {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return { ok: false, reason: 'invalid' }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, reason: 'protocol' }
  if (url.username || url.password) return { ok: false, reason: 'credentials' }
  if (url.port && url.port !== '80' && url.port !== '443') return { ok: false, reason: 'port' }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!host || host === 'localhost' || !host.includes('.') && !isIP(host)) return { ok: false, reason: 'host' }
  if (BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) return { ok: false, reason: 'host' }
  if (isIP(host) && !isPublicIp(host)) return { ok: false, reason: 'private' }
  return { ok: true, url }
}

type Resolver = (host: string) => Promise<string[]>

const systemResolver: Resolver = async (host) => (await lookup(host, { all: true, verbatim: true })).map((a) => a.address)

/** Full check: syntax plus every resolved address must be public. */
export async function checkPublicUrl(raw: string, resolve: Resolver = systemResolver): Promise<UrlCheck> {
  const syntax = checkUrlSyntax(raw)
  if (!syntax.ok) return syntax
  const host = syntax.url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host)) return syntax
  let addresses: string[]
  try {
    addresses = await resolve(host)
  } catch {
    return { ok: false, reason: 'dns' }
  }
  if (!addresses.length) return { ok: false, reason: 'dns' }
  if (!addresses.every(isPublicIp)) return { ok: false, reason: 'private' }
  return syntax
}
