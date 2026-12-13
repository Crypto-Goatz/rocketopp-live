/**
 * POST /api/hipaa/order — proxy to 0ncore.com with the shared webhook secret.
 *
 * Keeps the HIPAA_WEBHOOK_SECRET server-side; the browser never sees it.
 */

import { NextRequest, NextResponse } from 'next/server'
import { rejectBots } from '@/lib/security/bot'

const ONCORE_URL = process.env.ONCORE_API_URL || process.env.ONCORE_URL || 'https://0ncore.com'
const SECRET     = process.env.HIPAA_WEBHOOK_SECRET || ''

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  const blocked = await rejectBots()
  if (blocked) return blocked
  if (!SECRET) {
    return NextResponse.json({ error: 'server_not_configured' }, { status: 500 })
  }
  const body = await req.json().catch(() => ({}))
  if (!body?.assessmentId || !body?.customerEmail) {
    return NextResponse.json({ error: 'assessmentId + customerEmail required' }, { status: 400 })
  }
  const assessmentId = String(body.assessmentId)
  const customerEmail = String(body.customerEmail).trim().toLowerCase()
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assessmentId)) {
    return NextResponse.json({ error: 'assessment_not_found' }, { status: 404 })
  }
  if (!/^[^\s@<>"']{1,64}@[a-z0-9.-]{1,253}\.[a-z]{2,24}$/i.test(customerEmail)) {
    return NextResponse.json({ error: 'valid_email_required' }, { status: 400 })
  }

  // Attribute affiliate referral from the ropp_ref cookie when the client
  // didn't send one explicitly. 60-day cookie is set by <AffiliateTracker/>.
  const cookieRef = req.cookies.get('ropp_ref')?.value || null
  const referralCode = body.referralCode || cookieRef || null

  try {
    const r = await fetch(`${ONCORE_URL}/api/hipaa/order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hipaa-webhook-secret': SECRET,
      },
      body: JSON.stringify({
        assessmentId,
        customerEmail,
        customerName:  body.customerName ? String(body.customerName).slice(0, 120) : null,
        sourceSite:    body.sourceSite ? String(body.sourceSite).slice(0, 60) : 'rocketopp.com',
        referralCode:  referralCode ? String(referralCode).slice(0, 64) : null,
        creditHidden:  Boolean(body.creditHidden),
        tier:          Math.max(1, Math.min(4, Number(body.tier) || 1)),
        freeTest:      Boolean(body.freeTest),
      }),
    })
    const data = await r.json().catch(() => ({}))
    return NextResponse.json(data, { status: r.status })
  } catch (e) {
    return NextResponse.json({ error: 'proxy_failed', detail: e instanceof Error ? e.message : 'unknown' }, { status: 502 })
  }
}
