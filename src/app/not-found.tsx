import type { Metadata } from 'next'
import Link from 'next/link'

import { Capy } from './capy'
import { Lost } from './lost'

export const metadata: Metadata = { title: 'Page not found · Gripto' }

/**
 * Any address that is not the list. One card, built like a coin's (coin-list.tsx) from the
 * same fill, lip and edge: where the logo is, an empty ring; where the name is, what
 * happened; where the ticker is, the status; where the cap is, the address that was asked
 * for (lost.tsx puts it there: only the browser knows it). The whole card is the way back,
 * and says so at its right, where the price is. The tag is left out under 380px, where the
 * name and those words leave it no room.
 *
 * Above it the capy comes up from behind the card's top edge, looks at it, and loses its
 * coin (lost.tsx). It is in a box that ends 1px under that edge and stands under the box's
 * foot, so the box cuts it off: the sizes are capy-act.ts's (a 52px capy, 30px in from the
 * left of a box 124px wide), but the box is twice as tall, since the coin that drops onto
 * its head at the end starts above where that box ends, and was cut off by it. The box is
 * placed so the coin on its head is over the middle of the gap between the ring and the
 * name, as it is behind a card of the list.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-4 pb-[14vh]">
      <div data-card="" className="group relative">
        <div data-lost="" aria-hidden className="pointer-events-none absolute bottom-[calc(100%-1px)] left-4 h-24 w-[124px] overflow-hidden sm:left-[22px]">
          {/* With reduced motion it does not come up: it is up. */}
          <Capy drop={false} className="absolute top-24 left-[30px] size-[52px] origin-[30%_100%] motion-reduce:-translate-y-[31px]" />
        </div>
        <div aria-hidden className="lip absolute inset-x-0 top-0 -bottom-[3px] rounded-[20px]" />
        <div aria-hidden className="glow absolute inset-0 rounded-[20px]" />
        <Link href="/" data-card-link="" className="relative flex items-center gap-3 rounded-[20px] px-4 py-3 outline-none sm:gap-4 sm:px-5">
          <span className="size-10 shrink-0 rounded-full border border-white/8 bg-white/4" />
          <span className="min-w-0 flex-1">
            <span className="flex items-start gap-2 leading-snug">
              <h1 className="truncate text-[17px] font-bold tracking-[-0.01em]">Page not found</h1>
              <span className="mt-[5px] shrink-0 rounded-[3px] bg-[#5c74d6]/[0.17] px-[5px] font-mono text-[10px] leading-[13px] font-medium tracking-[0.07em] text-[#b7c3f0] shadow-[inset_0_0_0_1px_rgb(134_156_236/0.09)] max-[379px]:hidden">404</span>
            </span>
            <span data-lost-path="" className="mt-1 block h-5 truncate font-mono text-[13px] leading-5 text-[#7f828d]" />
          </span>
          {/* The words alone on a phone: with the arrow they took the room the name needs at
              390px. The arrow is for a pointer, which moves it. Under 360px, where the words
              no longer fit beside the name either, the arrow alone. */}
          <span className="flex shrink-0 items-center gap-1.5 font-mono text-[13px] whitespace-nowrap text-white/60 transition-colors duration-200 group-hover:text-white/95">
            <span className="max-[359px]:sr-only">Take me home</span>
            <svg viewBox="0 0 12 12" aria-hidden className="hidden size-[0.75em] transition-transform duration-200 group-hover:translate-x-0.5 max-[359px]:block sm:block" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 6h8M6.5 2.5L10 6 6.5 9.5" />
            </svg>
          </span>
        </Link>
        <span aria-hidden className="pointer-events-none absolute inset-0">
          <span className="rim absolute inset-0 rounded-[20px]" />
        </span>
        <Lost />
      </div>
    </main>
  )
}
