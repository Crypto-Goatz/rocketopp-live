import { createHmac, timingSafeEqual } from 'node:crypto'
import type { NextRequest } from 'next/server'

/**
 * Who is looking at the partner dashboard (/hipaa/affiliate/portal).
 *
 * Knowing an affiliate's email is NOT proof of being them (it used to be the
 * only check, for reading the row and for changing where commissions are paid).
 * Proof is having received an email at that address: a signed link key is
 * mailed to the affiliate (welcome email, or "email me my link"), and opening it
 * sets a signed httpOnly cookie for that email.
 *
 * HMAC-SHA256 under the admin signing secret with a purpose prefix, so a key minted
 * here can never be replayed as an admin session or vice versa.
 */

export const AFFILIATE_COOKIE = 'rop_affiliate_session'
const LINK_TTL_S = 7 * 24 * 60 * 60
const SESSION_TTL_S = 30 * 24 * 60 * 60

function key(): string {
  // Same secret choice as lib/admin/auth.ts; the purpose prefix in mac() keeps
  // the two kinds of token apart.
  const s = process.env.ADMIN_SESSION_SECRET
  if (s && s.length >= 16) return s
  const fb = process.env.SESSION_SECRET || process.env.CRON_SECRET
  if (fb) return `fallback:${fb}`
  throw new Error('[affiliate-session] no signing secret (set ADMIN_SESSION_SECRET)')
}
const b64u = (s: string) => Buffer.from(s).toString('base64url')
const unb64u = (s: string) => Buffer.from(s, 'base64url').toString('utf8')
function mac(purpose: string, email: string, exp: number): string {
  return createHmac('sha256', key()).update(`${purpose}|${email}|${exp}`).digest('base64url')
}
function eq(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

function mint(purpose: string, email: string, ttl: number): string {
  const e = email.trim().toLowerCase()
  const exp = Math.floor(Date.now() / 1000) + ttl
  return `${b64u(e)}.${exp}.${mac(purpose, e, exp)}`
}
function verify(purpose: string, token: string | null | undefined): string | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const email = unb64u(parts[0]).trim().toLowerCase()
    const exp = Number(parts[1])
    if (!email.includes('@') || !Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return null
    return eq(mac(purpose, email, exp), parts[2]) ? email : null
  } catch {
    return null
  }
}

/** The key that goes in an emailed dashboard link (?k=…). Valid 7 days. */
export const mintAffiliateLinkKey = (email: string) => mint('aff-link', email, LINK_TTL_S)
export const verifyAffiliateLinkKey = (k: string | null | undefined) => verify('aff-link', k)

/** The cookie a valid link key is exchanged for. Valid 30 days. */
export const mintAffiliateSession = (email: string) => mint('aff-session', email, SESSION_TTL_S)
export function readAffiliateSession(req: NextRequest): string | null {
  return verify('aff-session', req.cookies.get(AFFILIATE_COOKIE)?.value)
}
export const affiliateCookieOptions = {
  httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/', maxAge: SESSION_TTL_S,
}

export function affiliateDashboardLink(email: string): string {
  return `https://rocketopp.com/hipaa/affiliate/portal?k=${encodeURIComponent(mintAffiliateLinkKey(email))}`
}
