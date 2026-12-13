import { NextRequest, NextResponse } from 'next/server'
import { isCronRequest } from '@/lib/security/cron'

// Vercel Cron endpoint
// Runs daily at 9 AM UTC (configured in vercel.json)

export async function GET(request: NextRequest) {
  // Vercel Cron sends Authorization: Bearer $CRON_SECRET. A User-Agent proves nothing.
  if (!isCronRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Call the main pipeline endpoint
  const pipelineUrl = new URL('/api/content/pipeline', request.url)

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

    const result = await response.json()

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
