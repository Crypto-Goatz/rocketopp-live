import { NextResponse, type NextRequest } from 'next/server'
import { readSessionFromRequest } from '@/lib/admin/auth'
import { isAdmin } from '@/lib/auth/admin'

/**
 * Staff = someone signed in to /admin (Sign in with 0n3 or the CRM menu link,
 * HMAC-signed cookie, ADMIN_EMAILS allowlist) or a rocketopp account whose row
 * says is_admin / role admin|superadmin. A plain signed-up account is NOT staff.
 */
export async function isStaff(req: NextRequest): Promise<boolean> {
  if (readSessionFromRequest(req)) return true
  try {
    return await isAdmin()
  } catch {
    return false
  }
}

/** null when the caller is staff, otherwise the 401 to return. */
export async function requireStaff(req: NextRequest): Promise<NextResponse | null> {
  if (await isStaff(req)) return null
  return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
}
