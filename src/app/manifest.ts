import type { MetadataRoute } from 'next'

/**
 * What a phone needs to keep gripto on its home screen as an app: opened from there it has
 * no browser bars, and Android offers to install it. Nothing on the page asks for it.
 * The colours are the page's own (layout.tsx, globals.css), so the launch screen and the
 * status bar match. The icons are made from scripts/app-icon.svg.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // Capitalised here, as the page's title is: it is the label under the icon, beside other
    // apps' names. The site writes itself lowercase.
    name: 'Gripto',
    short_name: 'Gripto',
    description: 'Crypto prices with zero bloat.',
    start_url: '/',
    display: 'standalone',
    background_color: '#07080c',
    theme_color: '#07080c',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
