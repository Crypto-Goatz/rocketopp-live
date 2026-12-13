import { NextResponse } from 'next/server'
import { newOAuthState } from '@/lib/auth/oauth-state'

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID!
const GOOGLE_REDIRECT_URI = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/google/callback`

export async function GET() {
  const scopes = [
    'openid',
    'email',
    'profile'
  ].join(' ')

  const res = NextResponse.redirect('https://accounts.google.com/o/oauth2/v2/auth')
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: 'code',
    scope: scopes,
    access_type: 'offline',
    prompt: 'consent',
    state: newOAuthState(res),
  })
  res.headers.set('Location', `https://accounts.google.com/o/oauth2/v2/auth?${params}`)
  return res
}
