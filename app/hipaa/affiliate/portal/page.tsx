import type { Metadata } from 'next'
import Link from 'next/link'
import { AffiliateDashboard } from '@/app/dashboard/affiliate/affiliate-dashboard'

export const dynamic = 'force-dynamic'

/**
 * Partner dashboard for HIPAA affiliates, outside the member workspace.
 * /dashboard/* needs a rocketopp.com member session, which most partners do not
 * have; here the signed link from their email (or the affiliate cookie it sets)
 * is the sign-in. /dashboard/affiliate still renders the same view for members.
 */
export const metadata: Metadata = {
  title: 'HIPAA Partner Dashboard',
  description: 'Your referral link, clicks, conversions, payouts, and download kit.',
  robots: { index: false, follow: false },
}

export default function Page() {
  return (
    <main className="min-h-screen bg-black text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-5 h-14 flex items-center justify-between">
          <Link href="/hipaa/affiliate" className="text-[11px] font-bold uppercase tracking-widest text-white/60 hover:text-white">
            HIPAA Partner Program
          </Link>
        </div>
      </header>
      <AffiliateDashboard />
    </main>
  )
}
