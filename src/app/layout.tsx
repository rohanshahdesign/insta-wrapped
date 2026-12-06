import type { Metadata, Viewport } from "next";
import "@fontsource-variable/funnel-display/index.css";
import "@fontsource-variable/funnel-sans/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { SITE_URL } from "@/lib/config/site";
import { AnalyticsInit } from "@/components/analytics/AnalyticsInit";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Insta Wrapped: your Instagram year, developed",
  description:
    "Turn your Instagram data export into a beautiful, shareable recap. Processed entirely in your browser, so nothing is uploaded.",
  robots: { index: true, follow: true },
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
