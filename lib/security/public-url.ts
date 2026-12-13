import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

/**
 * Server-side fetches of a URL someone else chose (site scans, skill package
 * imports, assessments). The URL must be http(s) and every address its host
 * resolves to must be a public one: no loopback, private, link-local, CGNAT,
 * multicast or reserved ranges. Redirects are followed by hand so every hop is
 * checked the same way.
 */

function v4Private(ip: string): boolean {
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true
  const [a, b] = p
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}
function v6Private(ip: string): boolean {
  const x = ip.toLowerCase()
  if (x === '::' || x === '::1') return true
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x)
  if (mapped) return v4Private(mapped[1])
  return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(x) || x.startsWith('64:ff9b:') || x.startsWith('2001:db8')
}
export function isPrivateAddress(ip: string): boolean {
  const kind = isIP(ip)
  if (kind === 4) return v4Private(ip)
  if (kind === 6) return v6Private(ip)
  return true
}

export class UnsafeUrlError extends Error {}

/** Throws UnsafeUrlError unless the URL is http(s) on a host that resolves only to public addresses. */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let u: URL
  try { u = new URL(raw) } catch { throw new UnsafeUrlError('Invalid URL') }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new UnsafeUrlError('Only http(s) URLs are allowed')
  if (u.username || u.password) throw new UnsafeUrlError('URLs with credentials are not allowed')
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new UnsafeUrlError('That host is not reachable from here')
  }
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new UnsafeUrlError('That host is not reachable from here')
    return u
  }
  let addrs: { address: string }[]
  try { addrs = await lookup(host, { all: true }) } catch { throw new UnsafeUrlError('Could not resolve that host') }
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) {
    throw new UnsafeUrlError('That host is not reachable from here')
  }
  return u
}

/** fetch() for a caller-chosen URL: public hosts only, redirects re-checked hop by hop. */
export async function publicFetch(raw: string, init: RequestInit = {}, maxRedirects = 5): Promise<Response> {
  let current = raw
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const u = await assertPublicUrl(current)
    const res = await fetch(u, { ...init, redirect: 'manual' })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      current = new URL(res.headers.get('location') as string, u).toString()
      if (init.method === 'HEAD') continue
      continue
    }
    return res
  }
  throw new UnsafeUrlError('Too many redirects')
}
