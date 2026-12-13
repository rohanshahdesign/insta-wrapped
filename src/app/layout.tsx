import type { Metadata, Viewport } from "next";
import "@fontsource-variable/funnel-display/index.css";
import "@fontsource-variable/funnel-sans/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { SITE_URL } from "@/lib/config/site";
import { AnalyticsInit } from "@/components/analytics/AnalyticsInit";

const TITLE = "Insta Wrapped: your Instagram year, wrapped";
const DESCRIPTION =
  "A free Instagram Wrapped made from your own Instagram data: top people, Reels watched, doomscrolls, peak hour and your personality. Runs in your browser, no login, nothing uploaded.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s | Insta Wrapped" },
  description: DESCRIPTION,
  applicationName: "Insta Wrapped",
  keywords: [
    "Instagram Wrapped",
    "Instagram Wrapped 2026",
    "Instagram year in review",
    "Instagram recap",
    "Instagram stats",
    "Instagram screen time",
    "Instagram data export",
    "Spotify Wrapped for Instagram",
  ],
  category: "social",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Insta Wrapped",
    locale: "en_US",
    url: "/",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#15110e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {/* Anonymous, cookieless page views. Never sees the export: that stays in the browser. */}
        <Analytics />
        <AnalyticsInit />
      </body>
    </html>
  );
}
