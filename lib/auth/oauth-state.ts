import { randomBytes } from 'node:crypto'
import type { NextRequest, NextResponse } from 'next/server'
import { safeEqual } from '@/lib/security/safe-equal'

/**
 * OAuth `state`: a random nonce set in an httpOnly cookie when the flow starts
 * and required back, unchanged, on the callback. Without it, a browser can be
 * made to finish a Google flow someone else started (signing a person into
 * another account, or attaching the wrong Google account).
 */
const COOKIE = 'rop_oauth_state'

export function newOAuthState(res: NextResponse): string {
  const nonce = randomBytes(24).toString('base64url')
  res.cookies.set(COOKIE, nonce, { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/auth/google', maxAge: 600 })
  return nonce
}

/** True when the callback's state matches the cookie (it expires after 10 minutes). */
export function checkOAuthState(req: NextRequest, state: string | null): boolean {
  const expected = req.cookies.get(COOKIE)?.value
  return Boolean(state && expected && safeEqual(state, expected))
}
