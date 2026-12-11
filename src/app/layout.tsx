import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { Geist_Mono, IBM_Plex_Serif, Inter } from "next/font/google";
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

const description = "Top 100 coins by market cap, without stablecoins.";

// The preview image itself is app/opengraph-image.png and app/twitter-image.png.
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "gripto · crypto prices",
  description,
  openGraph: { title: "gripto · crypto prices", description, type: "website", siteName: "gripto", url: "/" },
  twitter: { card: "summary_large_image", title: "gripto · crypto prices", description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plexSerif.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="relative min-h-full font-sans">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
