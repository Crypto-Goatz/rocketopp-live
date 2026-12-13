/**
 * Which discount codes the HIPAA checkout accepts.
 *
 * A Stripe PROMOTION CODE is the public, typed thing, and it carries its own
 * rules (first-time only, minimum amount, expiry, max redemptions, customer).
 * Those rules are only enforced when the checkout session is given the
 * promotion code itself — handing Stripe the coupon underneath skips them.
 *
 * A raw COUPON id is an internal object. It is accepted only when it is on the
 * public list (HIPAA_PUBLIC_COUPON_IDS, comma separated; default LAUNCH25), so
 * an internal 100%-off coupon cannot be applied by guessing its id.
 */
export function publicCouponIds(): string[] {
  const raw = process.env.HIPAA_PUBLIC_COUPON_IDS || 'LAUNCH25'
  return raw.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean)
}
export function isPublicCouponId(code: string): boolean {
  return publicCouponIds().includes(code)
}
