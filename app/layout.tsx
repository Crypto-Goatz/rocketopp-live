import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import { Suspense } from "react"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import HqThemeStyle from "@/components/hq/HqThemeStyle"
import { LayoutWrapper } from "@/components/layout-wrapper"
import { AnalyticsProvider } from "@/components/analytics/analytics-provider"
import { Cro9Tracker } from "@/components/cro9-tracker"
import { AffiliateTracker } from "@/components/affiliate-tracker"
import { CookieConsent } from "@/components/cookie-consent"

const inter = Inter({ subsets: ["latin"] })

// Analytics IDs from environment variables
const GA4_ID = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID
const GTM_ID = process.env.NEXT_PUBLIC_GTM_CONTAINER_ID
const FB_PIXEL_ID = process.env.NEXT_PUBLIC_FB_PIXEL_ID
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID

export const metadata: Metadata = {
  title: {
    default: "RocketOpp — A Custom Website for Your Service Business",
    template: "%s | RocketOpp"
  },
  description:
    "Custom websites for small service businesses — book a free consultation, and if we're a good fit we custom build your website.",
  keywords:
    "website for small business, custom website for service business, website for contractors, website for plumbers, website for HVAC, lead management, appointment booking, RocketOpp",
  authors: [{ name: "RocketOpp", url: "https://rocketopp.com" }],
  creator: "RocketOpp",
  publisher: "RocketOpp",
  metadataBase: new URL("https://rocketopp.com"),
  // Each page points at ITSELF ('./' resolves against the page's own path, Next resolve-url.js). This read
  // "https://rocketopp.com" until 2026-12-13, which told Google 32 pages were copies of the homepage.
  alternates: {
    canonical: "./",
  },
  icons: {
    icon: [
      { url: "/brand/icon.png", type: "image/png" },
      { url: "/icon-dark-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
  },
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://rocketopp.com",
    title: "RocketOpp — A Custom Website for Your Service Business",
    description:
      "Custom-built small business websites. Year-end pricing through December 31.",
    siteName: "RocketOpp",
    images: [
      {
        url: "https://rocketopp.com/images/rocketopp-og.png",
        width: 1200,
        height: 630,
        alt: "RocketOpp - AI-Powered Business Automation",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "RocketOpp — A Custom Website for Your Service Business",
    description: "Fixed quotes. No discovery calls. Websites, automation and AI systems.",
    site: "@rocketopp",
    creator: "@rocketopp",
    images: [
      {
        url: "https://rocketopp.com/images/rocketopp-twitter.png",
        width: 1200,
        height: 600,
        alt: "RocketOpp - AI-Powered Business Automation",
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
  category: "Technology",
  classification: "Business Software",
}

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "RocketOpp",
  url: "https://rocketopp.com",
  logo: "https://rocketopp.com/images/rocketopp-logo.png",
  description: "Enterprise AI systems at startup speed. Websites, automation, CRM, SXO, PPC and MCP integration. Powered by 0nMCP and CRO9. An 0n Company.",
  address: {
    "@type": "PostalAddress",
    addressCountry: "US",
  },
  contactPoint: [
    {
      "@type": "ContactPoint",
      telephone: "+1-878-888-1230",
      contactType: "Customer Service",
      contactOption: "TollFree",
      areaServed: "US",
      availableLanguage: ["English"],
      hoursAvailable: {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        opens: "00:00",
        closes: "23:59",
      },
      description: "Jessica - AI Assistant available 24/7 for appointments, questions, and project inquiries",
    },
    {
      "@type": "ContactPoint",
      email: "Mike@rocketopp.com",
      contactType: "Sales",
      availableLanguage: ["English"],
    },
  ],
  sameAs: ["https://twitter.com/rocketopp", "https://linkedin.com/company/rocketopp", "https://github.com/rocketopp", "https://0nmcp.com", "https://cro9.com"],
  areaServed: "Worldwide",
  knowsAbout: [
    "Website Development",
    "AI Business Automation",
    "CRM Automation",
    "Search Experience Optimization",
    "PPC Management",
    "MCP Server Integration",
    "0nMCP",
    "CRO9",
  ],
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        {/*
          CRO9 conversion tracking (agency: mike@rocketopp.com)

          consent-mode was "gdpr" from 2026-06-26 until 2026-09-24, and in that
          mode the tracker sets status='pending', shows a banner and sends
          NOTHING until someone clicks accept. Measured: this site's CRO9 row
          held 1,504 events and ZERO of them came from rocketopp.com — three
          months of a tag that was present in the markup, loaded fine, and
          never delivered a single page view. Nothing reported it, because
          "installed" was defined as "any event row exists" and this row was
          full of somebody else's traffic.

          RocketOpp LLC is a Western PA business, so "ccpa" is the correct
          mode: track by default, and honour a Global Privacy Control signal
          from the browser. NOT "disabled" — that tracks regardless of GPC, and
          the tracker's own header reserves it for "use only where legal".
        */}
        <script
          src="https://www.cro9.com/cro9-tracker.js"
          data-api-key="cro9_6b7b63c6bf189906887805bd64c4330ad76dc10dc2db229b"
          data-endpoint="https://www.cro9.com/api/track/collect"
          data-consent-mode="ccpa"
          async
        />
        {/*
          CRO9 embeddable forms. Renders into any <div data-cro9-form="...">
          and does nothing at all on a page without one, which is why it can
          load site-wide rather than per page. Kept separate from the tracker
          on purpose: the tracker is on every page view and must stay small.
        */}
        <script src="https://www.cro9.com/cro9-form.js" async />
        {/* AI HQ — applies the saved global theme site-wide (no-op if unset) */}
        <HqThemeStyle />
        {/*
          Scroll-reveal gate. Runs before first paint so .reveal sections start
          hidden without a flash. Two guarantees this buys us:

          1. No JS (or this script blocked) => html.js-reveal is never set, the
             hidden base state in globals.css never applies, content is visible.
          2. JS present but the React observer never boots (hydration failure),
             so nothing would ever add .in-view => the failsafe below strips the
             class after 4s and the page un-hides itself. components/reveal.tsx
             clears the timer as soon as it takes over.

          Before this, .reveal hid unconditionally and only an IntersectionObserver
          could undo it — one hydration error blanked entire sections.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var d=document.documentElement;d.classList.add('js-reveal');" +
              "window.__revealFailsafe=setTimeout(function(){d.classList.remove('js-reveal')},4000)})()",
          }}
        />
      </head>
      <body className={inter.className}>
        <ThemeProvider attribute="class" forcedTheme="dark" disableTransitionOnChange>
          {/*
            SUSPENSE PLACEMENT IS LOAD-BEARING — do not hoist these boundaries.

            useSearchParams() makes the NEAREST Suspense boundary bail out of server
            rendering (BAILOUT_TO_CLIENT_SIDE_RENDERING). There used to be a single
            boundary here wrapping {children}, so every page on the site shipped an
            empty <body> and rendered client-side only. Google runs JS and indexed it
            anyway; GPTBot, ClaudeBot and PerplexityBot largely do not — so the whole
            AEO effort was invisible to the crawlers it was written for.

            Each search-params consumer now gets its own boundary, and children sit
            outside all of them. Never wrap {children} in a boundary shared with a
            component that reads search params.
          */}
          <AnalyticsProvider
            ga4Id={GA4_ID}
            gtmId={GTM_ID}
            fbPixelId={FB_PIXEL_ID}
            clarityId={CLARITY_ID}
          >
            <LayoutWrapper>{children}</LayoutWrapper>
            <CookieConsent />
            {/* CRO9 tracker — pageview + UTM capture across every route */}
            <Suspense fallback={null}>
              <Cro9Tracker siteId="site_rocketopp" />
            </Suspense>
            <Suspense fallback={null}>
              <AffiliateTracker />
            </Suspense>
          </AnalyticsProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
