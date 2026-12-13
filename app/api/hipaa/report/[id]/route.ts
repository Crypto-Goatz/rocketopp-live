/**
 * GET /api/hipaa/report/:id?t=<view-token>
 *
 * Proxy to 0ncore.com. The `t` query param is the report_view_token bound to
 * the order, and it is the ONLY thing that opens a report: this proxy does not
 * attach HIPAA_WEBHOOK_SECRET, because 0ncore treats that secret as full
 * authorization and would then never check `t`. The id must be a UUID, so it
 * can only ever name a report, never another 0ncore path.
 */

import { NextRequest, NextResponse } from 'next/server'

const ONCORE_URL = process.env.ONCORE_API_URL || 'https://0ncore.com'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const runtime = 'nodejs'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const t = new URL(req.url).searchParams.get('t') || ''
  if (!UUID.test(id)) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  if (!t) return NextResponse.json({ error: 'unauthorised' }, { status: 401 })
  const r = await fetch(`${ONCORE_URL}/api/hipaa/reports/${encodeURIComponent(id)}?t=${encodeURIComponent(t)}`)
  const data = await r.json().catch(() => ({}))
  return NextResponse.json(data, { status: r.status })
}
