import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { isStaff } from '@/lib/security/staff'
import { isCronRequest } from '@/lib/security/cron'
import { safeEqual } from '@/lib/security/safe-equal'

interface HealthCheck {
  service: string
  status: 'ok' | 'error' | 'missing'
  message: string
  latency?: number
}

export async function GET(request: NextRequest) {
  // The full check spends AI and calls Stripe and the CRM with live keys, and
  // names which secrets are configured. Only staff, the cron secret or
  // ADMIN_SYNC_TOKEN get it; everyone else gets a liveness answer.
  const trusted =
    isCronRequest(request) ||
    safeEqual(request.headers.get('x-admin-token'), process.env.ADMIN_SYNC_TOKEN) ||
    (await isStaff(request))
  if (!trusted) {
    return NextResponse.json({ status: 'ok', timestamp: new Date().toISOString() })
  }

  const checks: HealthCheck[] = []
  const startTime = Date.now()

  // 1. Supabase Check
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !supabaseKey) {
      checks.push({ service: 'Supabase', status: 'missing', message: 'Missing SUPABASE env vars' })
    } else {
      const start = Date.now()
      const supabase = createClient(supabaseUrl, supabaseKey)
      const { error } = await supabase.from('rocketopp_users').select('id').limit(1)
      const latency = Date.now() - start

      if (error) {
        checks.push({ service: 'Supabase', status: 'error', message: error.message, latency })
      } else {
        checks.push({ service: 'Supabase', status: 'ok', message: 'Connected', latency })
      }
    }
  } catch (e) {
    checks.push({ service: 'Supabase', status: 'error', message: String(e) })
  }

  // 2. AI (Groq via canonical SOP) Check
  try {
    const groqKey = process.env.GROQ_API_KEY

    if (!groqKey) {
      checks.push({ service: 'AI/Groq', status: 'missing', message: 'Missing GROQ_API_KEY' })
    } else {
      const start = Date.now()
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
          max_tokens: 10,
          messages: [{ role: 'user', content: 'Hi' }],
        }),
      })
      const latency = Date.now() - start

      if (r.ok) {
        checks.push({ service: 'AI/Groq', status: 'ok', message: 'Groq API working', latency })
      } else {
        checks.push({ service: 'AI/Groq', status: 'error', message: `HTTP ${r.status}`, latency })
      }
    }
  } catch (e: unknown) {
    const error = e as { message?: string }
    checks.push({ service: 'AI/Groq', status: 'error', message: error.message || String(e) })
  }

  // 3. GHL Check
  try {
    const ghlLocationId = process.env.GHL_LOCATION_ID
    const ghlPit = process.env.GHL_LOCATION_PIT

    if (!ghlLocationId || !ghlPit) {
      checks.push({ service: 'GHL', status: 'missing', message: 'Missing GHL_LOCATION_ID or GHL_LOCATION_PIT' })
    } else {
      const start = Date.now()
      const response = await fetch(
        `https://services.leadconnectorhq.com/locations/${ghlLocationId}`,
        {
          headers: {
            'Authorization': `Bearer ${ghlPit}`,
            'Version': '2021-07-28'
          }
        }
      )
      const latency = Date.now() - start

      if (response.ok) {
        const data = await response.json()
        checks.push({
          service: 'GHL',
          status: 'ok',
          message: `Connected to: ${data.location?.name || ghlLocationId}`,
          latency
        })
      } else {
        checks.push({ service: 'GHL', status: 'error', message: `HTTP ${response.status}`, latency })
      }
    }
  } catch (e) {
    checks.push({ service: 'GHL', status: 'error', message: String(e) })
  }

  // 4. Stripe Check
  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY

    if (!stripeKey) {
      checks.push({ service: 'Stripe', status: 'missing', message: 'Missing STRIPE_SECRET_KEY' })
    } else {
      const start = Date.now()
      const response = await fetch('https://api.stripe.com/v1/balance', {
        headers: { 'Authorization': `Bearer ${stripeKey}` }
      })
      const latency = Date.now() - start

      if (response.ok) {
        checks.push({ service: 'Stripe', status: 'ok', message: 'Connected', latency })
      } else {
        checks.push({ service: 'Stripe', status: 'error', message: `HTTP ${response.status}`, latency })
      }
    }
  } catch (e) {
    checks.push({ service: 'Stripe', status: 'error', message: String(e) })
  }

  // 5. Google OAuth Check
  const googleClientId = process.env.GOOGLE_CLIENT_ID
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET

  if (!googleClientId || !googleClientSecret) {
    checks.push({ service: 'Google OAuth', status: 'missing', message: 'Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET' })
  } else {
    checks.push({ service: 'Google OAuth', status: 'ok', message: 'Credentials configured' })
  }

  // 6. Gamma Check
  const gammaKey = process.env.GAMMA_API_KEY
  if (!gammaKey) {
    checks.push({ service: 'Gamma', status: 'missing', message: 'Missing GAMMA_API_KEY' })
  } else {
    checks.push({ service: 'Gamma', status: 'ok', message: 'Key configured' })
  }

  // 7. Session Secret
  const sessionSecret = process.env.SESSION_SECRET
  if (!sessionSecret) {
    checks.push({ service: 'Session', status: 'missing', message: 'Missing SESSION_SECRET' })
  } else {
    checks.push({ service: 'Session', status: 'ok', message: 'Configured' })
  }

  // Summary
  const totalLatency = Date.now() - startTime
  const okCount = checks.filter(c => c.status === 'ok').length
  const errorCount = checks.filter(c => c.status === 'error').length
  const missingCount = checks.filter(c => c.status === 'missing').length

  return NextResponse.json({
    status: errorCount > 0 ? 'degraded' : missingCount > 0 ? 'incomplete' : 'healthy',
    summary: {
      ok: okCount,
      errors: errorCount,
      missing: missingCount,
      total: checks.length
    },
    checks,
    totalLatency,
    timestamp: new Date().toISOString()
  })
}
