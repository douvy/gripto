import Image from 'next/image'
import Link from 'next/link'
import { connection } from 'next/server'

import { GlassCard } from '@/components/liquid-glass'
import { getGlobal, getTopCaps } from '@/lib/coins'
import { cap, displayName, price } from '@/lib/format'

import { FlipList } from './flip-list'

// The window the change under each price covers. The list itself is always the top 100.
export const PERIODS = ['1h', '24h', '7d'] as const
export type Period = (typeof PERIODS)[number]
export const DEFAULT: Period = '24h'

// Each coin is its own sheet of glass on a near-black page. Thin tint, so the blue glow
// behind each row (the `glow` layer below) is what colours it. `light: 1` turns the kit's
// lighting on for the lit rim; the kit's card ships with it off. `mirror`, `caustic` and
// `reflection` are off: they paint the backdrop's colour onto the glass in patches.
// `refraction: 0`: the bend pulls the glow into bright streaks at the ends of a row.
// The tint colour must stay dark: from about #8a8d93 up the kit treats the glass as light
// and turns the text dark. These only apply where the WebGL glass draws.
const TINT = 0.06
const OPTICS = { light: 1, rim: 0.5, rimWidth: 0.4, bevel: 0.3, inner: 0, refraction: 0, mirror: 0, caustic: 0, reflection: 0, saturation: 1.15, dark: { tintColor: '#12151f', borderAlpha: 0, outlineAlpha: 0 } }

/** Up-right for a gain, down-right for a loss. */
function Arrow({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden className={`mr-[0.35em] inline size-[0.75em] align-[-0.02em] ${up ? '' : 'rotate-90'}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 9.5l7-7M4 2.5h5.5v5.5" />
    </svg>
  )
}

/** The 1h / 24h / 7d chips. Small and quiet: only the current one has a fill and an edge, with a
 *  thicker bottom edge (a lip, like a key cap). The ticker labels have the same lip. */
export async function PeriodChips({ period }: { period: Promise<Period> }) {
  const current = await period
  return (
    <nav aria-label="Price change over" data-period-nav="" className="flex gap-1 font-serif text-[12px] font-medium tabular-nums">
      {PERIODS.map((p) => (
        <Link
          key={p}
          href={p === DEFAULT ? '/' : `/?change=${p}`}
          aria-current={p === current ? 'page' : undefined}
          // Switching the period must not jump the page back to the top.
          scroll={false}
          className="rounded-md border border-b-[2.5px] border-transparent px-2 py-1 text-white/45 hover:text-white/80 aria-[current]:border-white/12 aria-[current]:bg-white/6 aria-[current]:text-white/90"
        >
          {p}
        </Link>
      ))}
    </nav>
  )
}

/**
 * The total market cap of everything, next to the logo, in the header's quiet type: the
 * figure, and under it its 24h change. The change is always over 24h, whatever the period
 * chips say, so it is labelled.
 */
export async function MarketTotal() {
  // At request time, not at build: a build must not need the API key or a working CoinMarketCap.
  await connection()
  let g
  try {
    g = await getGlobal()
  } catch {
    // The header does without it. The list below reports its own errors.
    return null
  }
  const up = g.change24h >= 0
  const change = `${Math.abs(g.change24h).toFixed(2)}%`
  return (
    <p aria-label={`Total crypto market cap ${cap(g.totalCap)}, ${up ? 'up' : 'down'} ${change} in 24 hours`} className="flex flex-col font-serif leading-none font-medium tabular-nums">
      <span aria-hidden className="text-[13px] text-white/70">
        {cap(g.totalCap)}
      </span>
      <span aria-hidden className="mt-[5px] flex items-center gap-1 text-[11px] whitespace-nowrap text-white/40">
        24h
        <span className={`opacity-80 ${up ? 'text-[#62d67e]' : 'text-[#f07b7a]'}`}>
          <Arrow up={up} />
          {change}
        </span>
      </span>
    </p>
  )
}

export async function CoinList({ period }: { period: Promise<Period> }) {
  const [{ coins: shown, fetchedAt }, p] = await Promise.all([getTopCaps(), period])
  const time = new Date(fetchedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
  return (
    <>
      {/* The list is a client component only for drag-to-compare (see flip-list.tsx); the rows
          below are still rendered here. It gets each row's price and cap for the arithmetic. */}
      <FlipList coins={shown.map((c) => ({ symbol: c.symbol, price: c.quote.USD.price, cap: c.quote.USD.market_cap }))}>
        {shown.map((c, i) => {
          const q = c.quote.USD
          const change = p === '1h' ? q.percent_change_1h : p === '7d' ? q.percent_change_7d : q.percent_change_24h
          const up = change >= 0
          return (
            <li key={c.id} data-i={i} className="group relative">
              {/* Rank, in the gutter left of the card. On a phone there is no gutter, so it goes
                  in front of the cap instead (below). Plex Serif, like the 10/25/50 chips: everything
                  outside the cards is one quiet layer. 2px below centre, because the lip makes the
                  card read 4px taller. Brightens while the row is hovered. */}
              <span data-rank className="absolute top-[calc(50%+2px)] right-full mr-3 hidden -translate-y-1/2 font-serif text-[13px] leading-none font-medium text-white/60 tabular-nums transition-colors duration-200 group-hover:text-white/95 sm:block">
                {c.rank}
              </span>
              {/* The lip: the same shape 4px taller, behind the card, so a thicker edge shows along
                  the bottom like the side of a key cap. */}
              <div aria-hidden className="lip absolute inset-x-0 top-0 -bottom-1 rounded-[20px]" />
              <div aria-hidden className="glow absolute inset-0 rounded-[20px]" />
              {/* Before the glass has drawn (and where WebGL is off) the kit shows a charcoal panel
                  with a white border, which flashed on every load. Both are switched off here:
                  .glow and .rim already give the card its fill and edge. */}
              <GlassCard tint={TINT} blur={0} optics={OPTICS} className="rounded-[20px] border-transparent! bg-transparent!">
                {/* Name over market cap on the left; price over the change on the right. The row
                    is not a link: it is there to be dragged (flip-list.tsx), and a link's cursor
                    hid that. The source is linked once, under the list. */}
                <div className="flex items-center gap-3 px-4 py-3.5 tabular-nums sm:gap-4 sm:px-5">
                  {/* The logos are the only full-colour things on the page and were louder than the
                      names and prices, so at rest they are turned down a notch; the row under the
                      pointer, and the card being dragged, get theirs at full colour. The hairline
                      is the header's bottom border colour (.topbar), so every logo has the same
                      dark edge whatever its own colour. An outline, because an inset shadow on an image is
                      painted under the picture. 128px source: 64 was soft at 40px on a 2x screen. */}
                  <Image
                    src={`https://s2.coinmarketcap.com/static/img/coins/128x128/${c.id}.png`}
                    alt=""
                    width={40}
                    height={40}
                    unoptimized
                    className="size-10 shrink-0 rounded-full brightness-90 saturate-[0.8] outline-1 -outline-offset-1 outline-[#15171c] transition-[filter] duration-200 group-hover:brightness-100 group-hover:saturate-100 group-data-flip-drag:brightness-100 group-data-flip-drag:saturate-100"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] leading-snug font-bold tracking-[-0.01em]">{displayName(c.name)}</span>
                    {/* Second line: ticker, then cap. The ticker is left out when the name is the
                        ticker (BNB, XRP). On a phone the rank leads the line; there is no gutter.
                        A flex row, so the boxed label, the figure and the word share one centre
                        line: as inline text their different fonts and sizes sat at different heights.
                        Fixed height, the label's own: without it rows with a label were 3px taller
                        than rows without one (BNB, XRP). */}
                    <span className="mt-1 flex h-5 items-center gap-1.5 overflow-hidden font-mono text-[13px] leading-none whitespace-nowrap text-[#7f828d]">
                      <span className="sm:hidden">#{c.rank} ·</span>
                      {/* The ticker, as a small boxed label (square-ish corners, not a pill). */}
                      {c.symbol.toUpperCase() !== displayName(c.name).toUpperCase() && (
                        <span className="rounded-[5px] border border-b-2 border-white/12 bg-white/4 px-1.5 font-serif text-[11px] leading-[17px] font-medium tracking-wide text-[#9a9da8]">
                          {c.symbol}
                        </span>
                      )}
                      {/* A notch brighter than the ticker, so the caps read straight down the list
                          whether or not a row has a ticker in front. */}
                      {/* The figure and the word "cap" sit on a shared baseline, like one phrase; only
                          the boxed label is centred. Centring the small word made it float high. */}
                      <span className="flex items-baseline gap-1.5">
                        <span className="font-sans text-[13px] text-[#b3b6c1]">{cap(q.market_cap)}</span>
                        {/* No room for the word on a phone; the rank in front says what the line is. */}
                        <span className="hidden text-[11px] tracking-wide text-white/35 sm:inline">cap</span>
                      </span>
                    </span>
                  </span>
                  <span className="text-right">
                    <span data-flip-price className="block text-[17px] leading-snug">{price(q.price)}</span>
                    <span data-flip-note className={`mt-1 block font-mono text-[12px] leading-snug opacity-85 ${up ? 'text-[#62d67e]' : 'text-[#f07b7a]'}`}>
                      <Arrow up={up} />
                      {Math.abs(change).toFixed(2)}%
                    </span>
                  </span>
                </div>
              </GlassCard>
              {/* The lit edge, over the glass (see .rim): the kit's own line is the same weight all
                  round. `data-glass-skip` keeps it out of what the glass draws behind itself: the kit
                  does not read CSS masks, and would paint the whole gradient across the card. */}
              <span aria-hidden data-glass-skip="" className="rim-sides pointer-events-none absolute inset-0">
                <span data-glass-skip="" className="rim absolute inset-0 rounded-[20px]" />
              </span>
            </li>
          )
        })}
      </FlipList>
      {/* Below the list, in Plex Serif like the ranks and chips: what the drag does, then the
          source a notch dimmer. Two lines, so the hint is not read as part of the attribution. */}
      <div className="pt-2 text-center font-serif text-[12px] leading-relaxed font-medium tabular-nums">
        {/* Only where there is a mouse: on touch the drag is the page scroll. */}
        <p className="hidden text-white/45 [@media(pointer:fine)]:block">Drag a coin up or down to see its price at another coin&apos;s market cap.</p>
        <p className="text-white/30">
          <a href="https://coinmarketcap.com/" target="_blank" rel="noreferrer" className="transition-colors hover:text-white/60">
            CoinMarketCap
          </a>{' '}
          · {time} UTC
        </p>
      </div>
    </>
  )
}
