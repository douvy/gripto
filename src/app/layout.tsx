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

export const metadata: Metadata = {
  title: "topcaps",
  description: "Top crypto coins by market cap, without stablecoins.",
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
