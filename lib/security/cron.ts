import { safeEqual } from './safe-equal'

/**
 * Is this request our own scheduled job?
 *
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET` on every run, and our
 * own server-to-server hops send `x-cron-secret`. Nothing else counts: a
 * User-Agent, an `x-vercel-cron` header or an Origin is set by whoever sends the
 * request, so none of them proves anything. When CRON_SECRET is not set, no
 * request is a cron request.
 */
export function isCronRequest(req: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const auth = req.headers.get('authorization') || ''
  const x = req.headers.get('x-cron-secret') || ''
  return safeEqual(auth, `Bearer ${secret}`) || safeEqual(x, secret)
}
