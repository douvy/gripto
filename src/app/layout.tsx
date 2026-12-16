import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Geist_Mono, IBM_Plex_Serif, Inter } from "next/font/google";
import { HIDDEN_BOOT } from "@/lib/hidden";
import { KEPT_BOOT } from "@/lib/kept";

import { SCALE_BOOT } from "./scale";
import "./globals.css";

// Inter for names and prices; Geist Mono for the small data; IBM Plex Serif for the ticker
// labels and the 10/25/50 buttons.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const plexSerif = IBM_Plex_Serif({
  variable: "--font-plex-serif",
  subsets: ["latin"],
  weight: ["500"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Share links (iMessage, X, Slack) need absolute image URLs. On Vercel the production
// hostname comes from a system variable; locally it is the dev server.
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3001";

const description = "Crypto prices with zero bloat. The top 100 coins by market cap. Search reaches rank 500. Updated every 5 minutes. No accounts, no ads.";

// What the site is, for search engines. Not shown on the page.
const jsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "gripto",
  url: "https://gripto.io",
  description,
  applicationCategory: "FinanceApplication",
  operatingSystem: "Web",
});

// The preview image itself is app/opengraph-image.png and app/twitter-image.png.
// The page's own colour for the browser's bars (Safari on a phone tints them with it).
export const viewport: Viewport = { themeColor: "#07080c", colorScheme: "dark" };

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "Gripto",
  description,
  alternates: { canonical: "/" },
  openGraph: { title: "gripto", description, type: "website", siteName: "gripto", url: "/" },
  twitter: { card: "summary_large_image", title: "gripto", description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // `data-scales` is put on it before React arrives (scale.ts): its doing, not a mismatch.
      suppressHydrationWarning
      className={`${inter.variable} ${plexSerif.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="relative min-h-full font-sans">
        {/* Before anything else in the page: the coins this visitor has hidden are taken out
            before their cards arrive, so none is painted and then removed (lib/hidden.ts). */}
        {/* And whether a large screen gets the page a size up (scale.ts), before it is drawn at
            either size. */}
        <script dangerouslySetInnerHTML={{ __html: SCALE_BOOT }} />
        <script dangerouslySetInnerHTML={{ __html: HIDDEN_BOOT }} />
        <script dangerouslySetInnerHTML={{ __html: KEPT_BOOT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
