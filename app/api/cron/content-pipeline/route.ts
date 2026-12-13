import { NextRequest, NextResponse } from 'next/server'
import { isCronRequest } from '@/lib/security/cron'

// Vercel Cron endpoint
// Runs daily at 9 AM UTC (configured in vercel.json)

export async function GET(request: NextRequest) {
  // Vercel Cron sends Authorization: Bearer $CRON_SECRET. A User-Agent proves nothing.
  if (!isCronRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Call the main pipeline endpoint on the public host, the same base the
  // serp-track cron uses. The scheduler reaches this route on the deployment's
  // own *.vercel.app URL, which sits behind Vercel login, so a fetch back to
  // request.url was answered by the login wall and the pipeline never ran.
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://rocketopp.com'
  const pipelineUrl = new URL('/api/content/pipeline', baseUrl)

  try {
    const response = await fetch(pipelineUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.CONTENT_PIPELINE_SECRET}`,
        'x-cron-secret': process.env.CRON_SECRET || '',
      },
      body: JSON.stringify({ source: 'vercel-cron' }),
    })

    const result = await response.json().catch(() => ({}))

    // A refused or failed pipeline is a failed run, not a triggered one.
    if (!response.ok) {
      console.error(`[cron/content-pipeline] pipeline answered ${response.status}`)
      return NextResponse.json({ success: false, pipelineStatus: response.status, ...result }, { status: 502 })
    }

    return NextResponse.json({
      success: true,
      message: 'Content pipeline triggered',
      ...result,
    })
  } catch (error: any) {
    console.error('Cron trigger failed:', error)
    return NextResponse.json({
      success: false,
      error: error.message,
    }, { status: 500 })
  }
}
