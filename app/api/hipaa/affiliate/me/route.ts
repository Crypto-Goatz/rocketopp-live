/**
 * GET  /api/hipaa/affiliate/me[?k=<signed link key>]
 *   The signed-in affiliate + last 50 clicks + payouts. `k` (from the emailed
 *   dashboard link) is exchanged for the session cookie on first open.
 *
 * PUT  /api/hipaa/affiliate/me
 *   Update payout info for the signed-in affiliate only.
 *
 * POST /api/hipaa/affiliate/me  { email }
 *   "Email me my dashboard link". Sends a signed link ONLY to the address on an
 *   existing affiliate row, and always answers the same way, so it reveals
 *   nothing about who is an affiliate.
 *
 * Identity is never taken from the query or the body. It comes from having
 * received an email at the address: the signed link key, or the HIPAA customer
 * magic-link session (rop_hipaa_session) which 0ncore issued the same way.
 */

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/db/supabase'
import { rejectBots } from '@/lib/security/bot'
import {
  AFFILIATE_COOKIE, affiliateCookieOptions, mintAffiliateSession,
  readAffiliateSession, verifyAffiliateLinkKey,
} from '@/lib/hipaa/affiliate-session'
import { sendAffiliateSignInEmail } from '@/lib/affiliate-kit/welcome-email'

export const runtime = 'nodejs'

const ONCORE_URL = process.env.ONCORE_API_URL || 'https://0ncore.com'
const HIPAA_SECRET = process.env.HIPAA_WEBHOOK_SECRET || ''

const AFFILIATE_COLUMNS =
  'id, slug, email, first_name, last_name, company, payout_method, payout_email, commission_rate, total_clicks, total_conversions, total_earned_cents, total_paid_cents'

/** The proven email of the caller, or null. */
async function signedInEmail(req: NextRequest): Promise<{ email: string | null; fromLink: boolean }> {
  const k = req.nextUrl.searchParams.get('k')
  if (k) {
    const e = verifyAffiliateLinkKey(k)
    if (e) return { email: e, fromLink: true }
  }
  const fromCookie = readAffiliateSession(req)
  if (fromCookie) return { email: fromCookie, fromLink: false }
  // A HIPAA customer who signed in by magic link has proved the address too.
  const hipaaCookie = req.cookies.get('rop_hipaa_session')?.value
  if (hipaaCookie && HIPAA_SECRET) {
    try {
      const r = await fetch(`${ONCORE_URL}/api/hipaa/magic/verify?cookie=${encodeURIComponent(hipaaCookie)}`, {
        headers: { 'x-hipaa-webhook-secret': HIPAA_SECRET },
        signal: AbortSignal.timeout(8_000),
      })
      const data = (await r.json().catch(() => ({}))) as { email?: string }
      if (r.ok && typeof data.email === 'string' && data.email.includes('@')) {
        return { email: data.email.trim().toLowerCase(), fromLink: false }
      }
    } catch { /* fall through to signed-out */ }
  }
  return { email: null, fromLink: false }
}

export async function GET(req: NextRequest) {
  const { email, fromLink } = await signedInEmail(req)
  if (!email) return NextResponse.json({ error: 'sign_in_required' }, { status: 401 })

  const aff = await supabaseAdmin
    .from('hipaa_affiliates')
    .select(AFFILIATE_COLUMNS)
    .eq('email', email)
    .maybeSingle()

  if (!aff.data) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  const [clicks, payouts] = await Promise.all([
    supabaseAdmin
      .from('hipaa_affiliate_clicks')
      .select('id, created_at, converted, order_amount_cents, commission_cents, utm_source, utm_medium, landing_path')
      .eq('affiliate_id', aff.data.id)
      .order('created_at', { ascending: false })
      .limit(50),
    supabaseAdmin
      .from('hipaa_affiliate_payouts')
      .select('id, amount_cents, status, period_start, period_end, paid_at, method, reference')
      .eq('affiliate_id', aff.data.id)
      .order('created_at', { ascending: false }),
  ])

  const res = NextResponse.json({
    affiliate: aff.data,
    referralUrl: `https://rocketopp.com/hipaa?ref=${aff.data.slug}`,
    clicks: clicks.data || [],
    payouts: payouts.data || [],
  })
  if (fromLink) res.cookies.set(AFFILIATE_COOKIE, mintAffiliateSession(email), affiliateCookieOptions)
  return res
}

export async function PUT(req: NextRequest) {
  const { email } = await signedInEmail(req)
  if (!email) return NextResponse.json({ error: 'sign_in_required' }, { status: 401 })

  const body = await req.json().catch(() => ({})) as {
    payoutMethod?: string
    payoutEmail?: string
    payoutDetails?: Record<string, unknown>
  }
  const method = body.payoutMethod === 'ach' || body.payoutMethod === 'paypal' ? body.payoutMethod : null
  const payoutEmail = typeof body.payoutEmail === 'string' ? body.payoutEmail.trim().slice(0, 254) : ''
  const details = body.payoutDetails && typeof body.payoutDetails === 'object'
    ? Object.fromEntries(Object.entries(body.payoutDetails).slice(0, 10).map(([k, v]) => [k.slice(0, 40), String(v ?? '').slice(0, 120)]))
    : null

  const update = await supabaseAdmin
    .from('hipaa_affiliates')
    .update({
      payout_method: method,
      payout_email: payoutEmail || null,
      payout_details: details,
    })
    .eq('email', email)
    .select('id, payout_method, payout_email')
    .maybeSingle()

  if (update.error || !update.data) {
    return NextResponse.json({ error: 'update_failed' }, { status: 400 })
  }

  return NextResponse.json({ ok: true, affiliate: update.data })
}

export async function POST(req: NextRequest) {
  const blocked = await rejectBots()
  if (blocked) return blocked
  const body = await req.json().catch(() => ({})) as { email?: string }
  const email = String(body.email || '').trim().toLowerCase()
  if (!email || !email.includes('@') || email.length > 254) {
    return NextResponse.json({ error: 'valid_email_required' }, { status: 400 })
  }
  const aff = await supabaseAdmin
    .from('hipaa_affiliates')
    .select('email, first_name, crm_contact_id')
    .eq('email', email)
    .maybeSingle()
  if (aff.data) {
    const sent = await sendAffiliateSignInEmail({
      email: aff.data.email,
      firstName: aff.data.first_name,
      contactId: aff.data.crm_contact_id,
    })
    if (!sent.ok) console.error('[affiliate.me] sign-in email failed:', sent.error)
  }
  // Same answer whether or not the address is an affiliate.
  return NextResponse.json({ ok: true })
}
