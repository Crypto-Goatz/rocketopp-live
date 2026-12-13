/**
 * POST /api/sxo-aeo/scan — public scan + markdown markup pack.
 * Same engine running across the Rocket family + 0nMCP citation engine.
 */

import { NextRequest, NextResponse } from 'next/server'
import { runCombinedScan } from '@/lib/sxo-aeo/engine'
import { generateMarkdownReport } from '@/lib/sxo-aeo/markdown'
import { rejectBots } from '@/lib/security/bot'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 30

export async function POST(req: NextRequest) {
  const blocked = await rejectBots()
  if (blocked) return blocked
  try {
    const { url } = (await req.json()) as { url?: string }
    if (!url) return NextResponse.json({ error: 'url required' }, { status: 400 })
    const result = await runCombinedScan(url)
    const markdown = generateMarkdownReport(result)
    return NextResponse.json({ ...result, markdown })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
