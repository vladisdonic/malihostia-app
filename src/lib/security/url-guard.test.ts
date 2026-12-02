import { describe, expect, it } from 'vitest'
import { checkPublicUrl, checkUrlSyntax, isPublicIp } from './url-guard'

describe('url guard', () => {
  it('rejects private, loopback, link-local and special addresses', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1', '64:ff9b::a00:1']) {
      expect(isPublicIp(ip), ip).toBe(false)
    }
    for (const ip of ['1.1.1.1', '172.32.0.1', '93.184.216.34', '2a00:1450:4001::1', '::ffff:8.8.8.8']) expect(isPublicIp(ip), ip).toBe(true)
    expect(isPublicIp('not-an-ip')).toBe(false)
  })

  it('checks protocol, credentials, port and internal names', () => {
    expect(checkUrlSyntax('https://www.hotel.sk/deti').ok).toBe(true)
    expect(checkUrlSyntax('http://hotel.sk:80/').ok).toBe(true)
    expect(checkUrlSyntax('ftp://hotel.sk')).toEqual({ ok: false, reason: 'protocol' })
    expect(checkUrlSyntax('file:///etc/passwd')).toEqual({ ok: false, reason: 'protocol' })
    expect(checkUrlSyntax('https://user:pw@hotel.sk')).toEqual({ ok: false, reason: 'credentials' })
    expect(checkUrlSyntax('https://hotel.sk:8080')).toEqual({ ok: false, reason: 'port' })
    expect(checkUrlSyntax('http://localhost/')).toEqual({ ok: false, reason: 'host' })
    expect(checkUrlSyntax('http://intranet/')).toEqual({ ok: false, reason: 'host' })
    expect(checkUrlSyntax('http://db.internal/')).toEqual({ ok: false, reason: 'host' })
    expect(checkUrlSyntax('http://api.svc.cluster.local/')).toEqual({ ok: false, reason: 'host' })
    expect(checkUrlSyntax('http://169.254.169.254/latest')).toEqual({ ok: false, reason: 'private' })
    expect(checkUrlSyntax('http://[::1]/')).toEqual({ ok: false, reason: 'private' })
    expect(checkUrlSyntax('not a url')).toEqual({ ok: false, reason: 'invalid' })
  })

  it('requires every resolved address to be public', async () => {
    expect((await checkPublicUrl('https://hotel.sk', async () => ['93.184.216.34'])).ok).toBe(true)
    expect(await checkPublicUrl('https://evil.sk', async () => ['93.184.216.34', '10.0.0.5'])).toEqual({ ok: false, reason: 'private' })
    expect(await checkPublicUrl('https://gone.sk', async () => Promise.reject(new Error('ENOTFOUND')))).toEqual({ ok: false, reason: 'dns' })
    expect(await checkPublicUrl('https://empty.sk', async () => [])).toEqual({ ok: false, reason: 'dns' })
    expect((await checkPublicUrl('https://1.1.1.1/', async () => [])).ok).toBe(true)
    expect(await checkPublicUrl('ftp://hotel.sk', async () => ['1.1.1.1'])).toEqual({ ok: false, reason: 'protocol' })
  })
})
