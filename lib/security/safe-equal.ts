import { createHash, timingSafeEqual } from 'node:crypto'

/**
 * Constant-time string compare for shared secrets. Both sides are hashed first,
 * so neither the length nor the content of the secret shows in the timing.
 * An empty or missing secret never matches anything.
 */
export function safeEqual(given: string | null | undefined, expected: string | null | undefined): boolean {
  if (!given || !expected) return false
  const a = createHash('sha256').update(given).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}
