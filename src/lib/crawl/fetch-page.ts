import 'server-only'
import http from 'node:http'
import https from 'node:https'
import type { LookupFunction } from 'node:net'
import { lookup as dnsLookup } from 'node:dns'
import zlib from 'node:zlib'
import { checkUrlSyntax, isPublicIp } from '@/lib/security/url-guard'

// Hardened fetch for crawling hotel websites (admin AI extraction):
// - SSRF guard on the URL and on every redirect hop;
// - the address check runs inside `lookup`, i.e. at connect time, so a DNS
//   answer cannot change between the check and the connection (rebinding);
// - timeout, size cap, HTML/text only, no cookies or credentials.

export const CRAWLER_USER_AGENT = 'MaliHostiaBot/1.0 (+https://malihostia.sk/pre-hotely)'

export interface FetchedPage {
  url: string
  status: number
  contentType: string
  body: string
}

export class CrawlError extends Error {
  constructor(
    readonly code: 'blocked' | 'timeout' | 'too_large' | 'not_html' | 'http' | 'redirects' | 'network',
    message: string,
  ) {
    super(message)
    this.name = 'CrawlError'
  }
}

const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true, verbatim: true }, (err, addresses) => {
    if (err) return callback(err, '', 4)
    const list = addresses as unknown as { address: string; family: number }[]
    const blocked = list.find((a) => !isPublicIp(a.address))
    if (blocked || !list.length) return callback(new CrawlError('blocked', `non-public address for ${hostname}`), '', 4)
    if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: typeof list) => void)(null, list)
    callback(null, list[0].address, list[0].family)
  })
}

function once(url: URL, opts: { timeoutMs: number; maxBytes: number; accept: string }): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http
    const req = lib.request(
      url,
      {
        method: 'GET',
        lookup: guardedLookup,
        headers: { 'user-agent': CRAWLER_USER_AGENT, accept: opts.accept, 'accept-encoding': 'gzip, deflate, br', 'accept-language': 'sk,cs;q=0.8,en;q=0.5' },
        timeout: opts.timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = []
        let size = 0
        const enc = String(res.headers['content-encoding'] ?? '').toLowerCase()
        const stream =
          enc === 'gzip' ? res.pipe(zlib.createGunzip()) : enc === 'deflate' ? res.pipe(zlib.createInflate()) : enc === 'br' ? res.pipe(zlib.createBrotliDecompress()) : res
        stream.on('data', (c: Buffer) => {
          size += c.length
          if (size > opts.maxBytes) {
            req.destroy(new CrawlError('too_large', `larger than ${opts.maxBytes} bytes`))
            return
          }
          chunks.push(c)
        })
        stream.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }))
        stream.on('error', (e) => reject(e instanceof CrawlError ? e : new CrawlError('network', String(e))))
      },
    )
    req.on('timeout', () => req.destroy(new CrawlError('timeout', `timeout after ${opts.timeoutMs} ms`)))
    req.on('error', (e) => reject(e instanceof CrawlError ? e : new CrawlError('network', e.message)))
    req.end()
  })
}

export async function fetchPage(
  raw: string,
  { timeoutMs = 12_000, maxBytes = 2_500_000, maxRedirects = 5, accept = 'text/html,application/xhtml+xml;q=0.9,text/plain;q=0.5' } = {},
): Promise<FetchedPage> {
  let current = raw
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = checkUrlSyntax(current)
    if (!check.ok) throw new CrawlError('blocked', `${check.reason}: ${current}`)
    const res = await once(check.url, { timeoutMs, maxBytes, accept })
    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      current = new URL(res.headers.location, check.url).toString()
      continue
    }
    const contentType = String(res.headers['content-type'] ?? '').toLowerCase()
    if (res.status >= 400) throw new CrawlError('http', `HTTP ${res.status} for ${current}`)
    if (!/text\/html|application\/xhtml|text\/plain/.test(contentType)) throw new CrawlError('not_html', `${contentType || 'unknown type'} at ${current}`)
    const charset = /charset=([\w-]+)/.exec(contentType)?.[1]?.toLowerCase()
    const decoder = new TextDecoder(charset && charset !== 'utf8' ? charset : 'utf-8', { fatal: false })
    return { url: check.url.toString(), status: res.status, contentType, body: decoder.decode(res.body) }
  }
  throw new CrawlError('redirects', `more than ${maxRedirects} redirects from ${raw}`)
}
