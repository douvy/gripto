import Image from 'next/image'
import { cookies } from 'next/headers'
import Link from 'next/link'
import { connection } from 'next/server'
import type { ReactNode } from 'react'

import { GlassCard } from '@/components/liquid-glass'
import { slight, yearAgo } from '@/lib/chart'
import { getAllCoins, getFetched, getGlobal, getTopCaps, getYear } from '@/lib/coins'
import { pegged } from '@/lib/flip'
import { cap, displayName, percent, price, rising, trim } from '@/lib/format'
import { KEPT_COOKIE, type Sort, above, movers, parseKept } from '@/lib/kept'

import { CapyCoin } from './capy-motion'
import { FlipList } from './flip-list'
import { Keep, KeepToggle } from './kept'
import { MiniSpark } from './mini-spark'
import { Refresh } from './refresh'
import milady from './milady.png'

// The window the change under each price covers. The list itself is always the top 100.
// The list's data has a figure for the first three. A year's is worked out in the browser,
// row by row as each comes near the screen, from that coin's year of prices (the same ones
// its card's 1Y chart draws: flip-list.tsx, `yearChange`); until then the row shows a dash.
export const PERIODS = ['1h', '24h', '7d', '1y'] as const
export type Period = (typeof PERIODS)[number]
export const DEFAULT: Period = '24h'

// The spans the chart in an open row can show: the name flip-list.tsx fetches it by, and the
// chip's label. The first three are CoinMarketCap's chart files; the year comes from
// /api/history. There is no longer one: the plan's history stops at 12 months.
const RANGES = [
  ['1d', '24H'],
  ['7d', '7D'],
  ['30d', '1M'],
  ['1y', '1Y'],
] as const

// An action in the last line of an open card (Pin, Hide).
const FOOT =
  'relative flex h-8 cursor-pointer items-center gap-[6px] font-mono text-[11px] leading-none tracking-[0.02em] text-white/50 transition-[color,transform] after:absolute after:-inset-x-2.5 after:-inset-y-1.5 hover:text-white/95 active:scale-[0.97] active:text-white/95 aria-pressed:text-white/95'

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

/** A coin's change over a period, percent, as the list has it: it has none for a year. */
function listed(q: { percent_change_1h: number | null; percent_change_24h: number | null; percent_change_7d: number | null }, p: Period): number | null {
  return p === '1h' ? q.percent_change_1h : p === '7d' ? q.percent_change_7d : p === '1y' ? null : q.percent_change_24h
}

/** The page's address for a period, keeping the coin search found (if any) above the list, and the list's order. */
function home(p: Period, coin: number | null, sort: Sort = null): string {
  const query = [p === DEFAULT ? '' : `change=${p}`, coin ? `coin=${coin}` : '', sort ? `sort=${sort}` : ''].filter(Boolean).join('&')
  return query ? `/?${query}` : '/'
}

/** The 1h / 24h / 7d / 1y chips, in the header. Small and quiet: only the current one has a
 *  fill and an edge, with a thicker bottom edge (a lip, like a key cap). Another period keeps
 *  the list's order (SortChips). */
export async function PeriodChips({ period, found, sort }: { period: Promise<Period>; found: Promise<number | null>; sort: Promise<Sort> }) {
  const [current, coin, by] = await Promise.all([period, found, sort])
  return (
    <nav aria-label="Price change over" data-period-nav="" className="flex gap-1 font-serif text-[12px] font-medium tabular-nums max-[359px]:gap-0.5">
      {PERIODS.map((p) => (
        <Link
          key={p}
          href={home(p, coin, by)}
          aria-current={p === current ? 'page' : undefined}
          // Switching the period must not jump the page back to the top.
          scroll={false}
          // On a phone each takes a touch 10px above and below what is drawn (`after:`): 46px tall.
          // Under 360px the four are set closer (less padding, a smaller gap): at 320 they
          // pushed the search button onto the market total.
          className="relative rounded-md border border-b-[2.5px] border-transparent px-2 py-1 whitespace-nowrap text-white/45 max-[359px]:px-1 after:absolute after:-inset-x-0.5 after:-inset-y-2.5 hover:text-white/80 aria-[current]:border-white/12 aria-[current]:bg-white/6 aria-[current]:text-white/90 sm:after:hidden"
        >
          {p.toUpperCase()}
        </Link>
      ))}
    </nav>
  )
}

/**
 * The list's order, as a row of words above the list, under the period chips and at their
 * right edge: by market cap (as it comes), or by the change the rows show, the biggest
 * gain first or the biggest loss first. Read with the row above: 24H, Gainers.
 *
 * A tier under the header's chips, not a second row of them (three key caps in a column,
 * with the search box, were the same button three times; a chip in the capy's brown was
 * quieter and still too much): plain words, mono and small, the chosen one near white with
 * a thin line under it in the capy's orange. The rest are grey and have no line.
 * Words and nothing else. No label before them (the chosen one says what the row is), no
 * second press of a period chip (not found, not understood), and no icon before each word
 * (tried: they said the words again, and there was no room for them on a small phone).
 * Each takes a touch 45px tall (`after:`).
 * It shares its line with the count of hidden coins, at the left (page.tsx, hidden.tsx).
 */
export async function SortChips({ period, found, sort }: { period: Promise<Period>; found: Promise<number | null>; sort: Promise<Sort> }) {
  const [p, coin, by] = await Promise.all([period, found, sort])
  const ways: [Sort, string][] = [
    [null, 'Market cap'],
    ['gain', 'Gainers'],
    ['loss', 'Losers'],
  ]
  return (
    <nav aria-label="Sort the list by" className="flex shrink-0 gap-1 font-mono text-[11px] leading-none tracking-[0.04em] max-sm:group-has-[[aria-expanded=true]]/bar:hidden">
      {ways.map(([way, word]) => (
        <Link
          key={word}
          href={home(p, coin, way)}
          aria-current={way === by ? 'true' : undefined}
          scroll={false}
          className="relative px-2 py-[5px] whitespace-nowrap text-white/50 decoration-[#e08a4a]/45 decoration-1 underline-offset-[5px] transition-colors duration-150 max-[359px]:px-1.5 after:absolute after:-inset-x-0.5 after:-inset-y-3 hover:text-white/85 aria-[current]:text-white/95 aria-[current]:underline sm:after:-inset-y-1.5"
        >
          {word}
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
  const up = rising(g.change24h)
  const change = `${Math.abs(g.change24h).toFixed(2)}%`
  return (
    <p aria-label={`Total crypto market cap ${cap(g.totalCap)}, ${up ? 'up' : 'down'} ${change} in 24 hours`} className="flex flex-col font-serif leading-none font-medium tabular-nums">
      <span aria-hidden className="text-[14px] text-white/90">
        {cap(g.totalCap)}
      </span>
      <span aria-hidden className="mt-[5px] flex items-center gap-1 text-[11px] whitespace-nowrap text-white/40">
        24H
        <span className={`opacity-[0.88] ${up ? 'text-[#14c94d]' : 'text-[#ff4a4d]'}`}>
          <Arrow up={up} />
          {change}
        </span>
      </span>
    </p>
  )
}

/**
 * The refresher (refresh.tsx), told when the list's prices were fetched from CoinMarketCap and
 * how old that made them as this was sent. The same cached answer the list is drawn from
 * (lib/coins.ts): no further request. If there is none, the list reports that itself, and the
 * refresher keeps asking.
 */
export async function Fresh() {
  await connection()
  const fetched = await getFetched().catch(() => null)
  return <Refresh at={fetched?.at} age={fetched?.age} />
}

// The widths (px) of the name and cap bars in the rows shown while the list loads: uneven,
// like names.
const GHOSTS = [
  [72, 132],
  [96, 136],
  [44, 96],
  [40, 96],
  [70, 130],
  [58, 128],
  [104, 140],
  [64, 96],
]

/**
 * What stands in for the list while it loads: the cards themselves, empty. Same size, fill,
 * lip and lit edge as a real row (so nothing moves when the list arrives), with a ring where
 * the logo will be and bars where the words and figures will be. A soft light runs down them,
 * one row after the next (.ghost in globals.css), and the rows fade out towards the bottom.
 */
export function CoinListLoading() {
  return (
    <ol role="status" aria-label="Loading coins" className="ghosts flex flex-col gap-[13px]">
      {GHOSTS.map(([name, cap], i) => (
        <li key={i} aria-hidden className="relative h-[73px]">
          <div className="lip absolute inset-x-0 top-0 -bottom-[3px] rounded-[20px]" />
          <div className="glow absolute inset-0 rounded-[20px]" />
          <div className="ghost absolute inset-0 flex items-center gap-3 px-4 sm:gap-4 sm:px-5" style={{ animationDelay: `${i * 110}ms` }}>
            <span className="size-10 shrink-0 rounded-full border border-white/8 bg-white/4" />
            <span className="flex flex-1 flex-col gap-2.5">
              <span className="h-3 rounded-full bg-white/12" style={{ width: name }} />
              <span className="h-2.5 rounded-full bg-white/6" style={{ width: cap }} />
            </span>
            <span className="flex flex-col items-end gap-2.5">
              <span className="h-3 w-20 rounded-full bg-white/12" />
              <span className="h-2.5 w-14 rounded-full bg-white/6" />
            </span>
          </div>
          <span className="pointer-events-none absolute inset-0">
            <span className="rim absolute inset-0 rounded-[20px]" />
          </span>
        </li>
      ))}
    </ol>
  )
}

export async function CoinList({ period, found, sort }: { period: Promise<Period>; found: Promise<number | null>; sort: Promise<Sort> }) {
  const [{ coins: top }, p, coin, by, jar] = await Promise.all([getTopCaps(), period, found, sort, cookies()])
  // A coin found by search, from outside the top 100, goes above the list as a card like any
  // other (it opens, and it can be dragged onto the rest). One from the list is not repeated.
  // Under it are Keep and Clear. The coins this visitor has kept (lib/kept.ts; any coin can
  // be, from its open card) go above the list too, after it, in the order they are kept in,
  // with a faint line between them and the list. One of them that is in the list is taken
  // out of it there, and keeps its own rank on its card.
  const kept = parseKept(jar.get(KEPT_COOKIE)?.value)
  const over = coin || kept.length ? above(top, await getAllCoins(), kept, coin) : { found: undefined, kept: [], rest: top }
  const extra = over.found
  const lastKept = over.kept.at(-1)
  const before = (extra ? 1 : 0) + over.kept.length
  // The list itself, under those: by market cap, or by the change shown (SortChips). Each
  // card keeps its market cap rank.
  // For a year the list has no figure to order by: every coin's year is fetched for it (each
  // is cached for a day, so this is slow once a day at most), and a coin not yet a year old,
  // or whose year cannot be had, goes last.
  const years = by && p === '1y' ? new Map(await Promise.all(over.rest.map(async (c) => [c.id, yearAgo(await getYear(c.id).catch(() => []))] as const))) : null
  const moved = (c: (typeof top)[number]) => {
    if (!years) return listed(c.quote.USD, p)
    const ago = years.get(c.id)
    return ago ? (c.quote.USD.price / ago - 1) * 100 : null
  }
  const rest = by ? movers(over.rest, moved, by) : over.rest
  const shown = [...(extra ? [extra] : []), ...over.kept, ...rest]
  const inTop = new Set(top.map((c) => c.id))
  return (
    <>
      {/* The list is a client component only for drag-to-compare (see flip-list.tsx); the rows
          below are still rendered here. It gets each row's price and cap for the arithmetic. */}
      <FlipList
        coins={shown.map((c) => {
          const q = c.quote.USD
          return {
            symbol: c.symbol,
            price: q.price,
            cap: q.market_cap,
            pegged: pegged(c.tags),
            // The change the row shows shut, and the ones it shows open, by the chart's span.
            home: [p.toUpperCase(), listed(q, p)] as [string, number | null],
            changes: { '1d': q.percent_change_24h, '7d': q.percent_change_7d, '30d': q.percent_change_30d },
          }
        })}
      >
        {shown.flatMap((c, i) => {
          const q = c.quote.USD
          const change = listed(q, p)
          // No figure (null): a dash, in neither green nor red, with no arrow.
          const up = change === null || rising(change)
          // The figures a pressed row opens to show. All from the same response as the row:
          // no further request. A dash where CoinMarketCap has no figure. The market cap is not
          // repeated (it is on the row).
          // The supply is one line: how many coins there are, then, quieter, of how many
          // there can ever be, where there is such a number. No ticker: the card names it.
          const supply = (
            <>
              {trim(c.circulating_supply)}
              {c.max_supply ? <span className="text-white/45"> / {trim(c.max_supply)}</span> : null}
            </>
          )
          const stats: [string, ReactNode][] = [
            ['24H Volume', cap(q.volume_24h)],
            ['Fully Diluted Value', q.fully_diluted_market_cap ? cap(q.fully_diluted_market_cap) : '—'],
            ['Circulating Supply', supply],
          ]
          // The list takes the place of its empty cards (CoinListLoading): the cards are already
          // there, so only what is in them comes in, each row 30ms after the one above (.arrive
          // in globals.css), the way the light ran down the empty ones. The first screenful
          // only: the rest are in place before anyone scrolls to them.
          // (Counted from the top of the list proper, so the coins above it do not shift
          // which rows these are.)
          const n = i - before
          const arrive = n < 10 ? { animationDelay: `${Math.max(n, 0) * 30}ms` } : { animation: 'none' }
          const card = (
            <li key={c.id} data-i={i} data-id={c.id} data-price={q.price} data-pct={change ?? undefined} data-name={displayName(c.name)} data-symbol={c.symbol} data-kept={over.kept.includes(c) ? (inTop.has(c.id) ? 'top' : '') : undefined} className={`group relative ${c === extra ? 'mb-8' : ''}`}>
              {/* Under a found coin: what it is doing here, and the way back to the plain list.
                  In the gap before the list, in the footer's quiet serif. */}
              {c === extra && (
                <p className="absolute inset-x-1 top-full mt-3 flex items-center justify-between font-serif text-[12px] leading-none font-medium text-white/40">
                  <span>Outside the top 100, smoove off</span>
                  {/* Pin: the coin stays above the list on later visits (kept.tsx). Clear:
                      back to the plain list. Once it is kept, neither is shown: it is let go
                      from its open card, or by hiding it (flip-list.tsx). */}
                  {/* Cut like the period chips in the header (PeriodChips): Keep is the one with
                      the fill, the edge and the thicker bottom edge, Clear the quiet one beside
                      it. On a phone each takes a touch 10px above and below what is drawn. */}
                  <span className="flex gap-1">
                    <Keep id={c.id} href={home(p, null)} />
                    <Link
                      href={home(p, null)}
                      scroll={false}
                      className="relative rounded-md border border-b-[2.5px] border-transparent px-2 py-1 text-white/45 transition-colors after:absolute after:-inset-x-0.5 after:-inset-y-2.5 hover:text-white/80 sm:after:hidden"
                    >
                      Clear
                    </Link>
                  </span>
                </p>
              )}
              {/* Rank, where there is a gutter: beside the card, in Plex Serif, like the period
                  chips (everything outside the cards is one quiet layer), 40px down, a fixed
                  distance and not half the card, so it stays beside the name when the card
                  opens; it brightens while the row is hovered. On a phone there is no gutter
                  and the rank is a tag beside the cap, in the row (below).
                  Kept out of the picture the glass takes of what is behind it. */}
              <span
                data-rank
                data-glass-skip=""
                style={arrive}
                className="arrive-rank absolute top-9 right-full mr-3 hidden -translate-y-1/2 font-serif text-[13px] leading-none font-medium text-white/60 tabular-nums transition-colors duration-200 group-hover:text-white/95 sm:block"
              >
                {c.cmc_rank}
              </span>
              {/* The lip: the same shape 3px taller, behind the card, so a thicker edge shows along
                  the bottom like the side of a key cap. */}
              <div aria-hidden className="lip absolute inset-x-0 top-0 -bottom-[3px] rounded-[20px]" />
              <div aria-hidden className="glow absolute inset-0 rounded-[20px]" />
              {/* Before the glass has drawn (and where WebGL is off) the kit shows a charcoal panel
                  with a white border, which flashed on every load. Both are switched off here:
                  .glow and .rim already give the card its fill and edge. */}
              <GlassCard tint={TINT} blur={0} optics={OPTICS} className="rounded-[20px] border-transparent! bg-transparent!">
                {/* Name over market cap on the left; price over the change on the right. The row
                    is not a link: it is there to be dragged (flip-list.tsx), and a link's cursor
                    hid that. The source is linked once, under the list. */}
                {/* A press that does not move opens the row's figures (below); one that moves is
                    the drag. flip-list.tsx does both, and keeps `aria-expanded` true to it. */}
                <div data-row role="button" tabIndex={0} aria-expanded={false} style={arrive} className="arrive relative flex items-center gap-3 rounded-[20px] px-4 py-3 tabular-nums outline-none focus-visible:ring-1 focus-visible:ring-white/35 sm:gap-4 sm:px-5">
                  {/* The logos are the only full-colour things on the page and were louder than the
                      names and prices, so at rest they are turned down a notch; the row under the
                      pointer, and the card being dragged, get theirs at full colour.
                      128px source: 64 was soft at 40px on a 2x screen. */}
                  {/* A little light on the coin, as on a glass bead: a soft highlight from the upper
                      left and a shade at the foot (.coin, drawn over the picture). */}
                  {/* A sideways flick across it spins it (flip-list.tsx, `[data-coin]`). */}
                  <span data-coin className="coin relative size-10 shrink-0 rounded-full">
                    <Image
                      src={`https://s2.coinmarketcap.com/static/img/coins/128x128/${c.id}.png`}
                      alt=""
                      width={40}
                      height={40}
                      unoptimized
                      className="size-10 rounded-full brightness-90 saturate-[0.8] transition-[filter] duration-200 group-hover:brightness-100 group-hover:saturate-100 group-data-flip-drag:brightness-100 group-data-flip-drag:saturate-100 group-data-open:brightness-100 group-data-open:saturate-100"
                    />
                  </span>
                  <span data-lines className="min-w-0 flex-1">
                    {/* First line: the name, and after it the ticker as a tag: mono capitals in
                        one blue at three strengths (a thin wash of it for the patch, so the card
                        shows through; a paler one for the letters; an edge too faint to be a line,
                        there to keep the corners). It was near-white on solid navy, and louder
                        than the price. No lip, so it does not look like the period chips,
                        which are pressed. It is part of what the coin is called,
                        not of the money under it. Left out when the name is the ticker (BNB, XRP).
                        A long name is cut short; the tag is always whole. As tall as the name's
                        capitals and level with them: its top at their top (5px down the line), its
                        bottom on the baseline. */}
                    <span className="flex items-start gap-2 leading-snug">
                      <span className="truncate text-[17px] font-bold tracking-[-0.01em]">{displayName(c.name)}</span>
                      {c.symbol.toUpperCase() !== displayName(c.name).toUpperCase() && (
                        <span className="mt-[5px] shrink-0 rounded-[3px] bg-[#5c74d6]/[0.17] shadow-[inset_0_0_0_1px_rgb(134_156_236/0.09)] px-[5px] max-[359px]:hidden font-mono text-[10px] leading-[13px] font-medium tracking-[0.07em] text-[#b7c3f0]">
                          {c.symbol}
                        </span>
                      )}
                    </span>
                    {/* Second line: the cap alone, so it starts at the same place on every row.
                        Fixed height, so every row is as tall as when this line held a boxed label. */}
                    <span className="mt-1 flex h-5 items-center gap-1.5 overflow-hidden font-mono text-[13px] leading-none whitespace-nowrap text-[#7f828d]">
                      {/* The figure and the word "cap" sit on a shared baseline, like one phrase. */}
                      <span className="flex items-baseline gap-1.5">
                        {/* On a phone, where there is no gutter, the rank is here: it is the rank by
                            market cap, so it leads the cap, in this group so all three sit on one
                            baseline. A size under the cap figure, in the line's mono, dimmer, and
                            11px from it (6px on the narrowest phones, where a six-figure price
                            leaves no room): the quieter of the two figures. Lifted 1px off the
                            baseline: its digits are 0.9px shorter than the cap's, and level tops
                            read better than level feet, where it looked sunk. Not a tag: the ticker above is the row's one tag, and a second looked
                            like something to press. `data-rank`: hidden while its card is dragged. */}
                        <span data-rank className="relative -top-px mr-[5px] text-[12px] text-white/40 tabular-nums max-[359px]:mr-0 sm:hidden">#{c.cmc_rank}</span>
                        {/* `data-flip-cap`: a pegged coin's drag is shown here (flip-list.tsx). */}
                        <span data-flip-cap className="font-sans text-[13px] text-[#9a9ca8]">{cap(q.market_cap)}</span>
                        {/* Left out on the narrowest phones, like the ticker: beside a six-figure price the
                            line had room for half the word. */}
                        <span className="text-[11px] tracking-wide text-white/45 max-[359px]:hidden">cap</span>
                      </span>
                    </span>
                  </span>
                  {/* As tall as the column on the left, line for line (the change is 20px high like
                      the cap), so the price sits level with the name and the change with the cap. */}
                  <span className="text-right">
                    <span data-flip-price className="block text-[18px] leading-[23.375px] font-semibold tracking-[-0.01em] text-white tabular-nums">{price(q.price)}</span>
                    <span data-flip-note className={`mt-1 block font-mono text-[13px] leading-5 opacity-[0.94] ${change === null ? 'text-white/45' : up ? 'text-[#14c94d]' : 'text-[#ff4a4d]'}`}>
                      {/* What the change is over: the header's period, or, while the row is open,
                          its chart's span (flip-list.tsx rewrites the word and the figure, and
                          turns the arrow). The word shows only on an open row (globals.css): on
                          the others it would repeat the chip in the header, which stays in view. Each is one string, so React and that code both set it
                          as the element's text. */}
                      {/* The small chart (mini-spark.tsx). On a phone it hangs off the left of
                          the change: this is a point at the start of the line's text, of no
                          size, level with the middle of the figures, and the chart is placed
                          from it. From 640px the chart is placed from the row instead (which
                          is `relative` for it), in its own column.
                          Not for 1H: there is a chart file for a day and for a week and a
                          year of prices, none for an hour, and a day's line beside an hour's
                          change would be a line and a figure about two different things. None
                          either for a coin with no change to go beside. For 1Y the chart
                          brings the change with it (see PERIODS). */}
                      {p !== '1h' && (change !== null || p === '1y') && (
                        <span className="inline-block size-0 align-middle max-sm:relative">
                          <MiniSpark id={c.id} file={p === '7d' ? '7d' : p === '1y' ? '1y' : '1d'} up={p === '1y' ? null : up} slight={change !== null && slight(change)} calm={pegged(c.tags)} delay={n < 10 ? Math.max(n, 0) * 30 + 150 : 0} />
                        </span>
                      )}
                      <span data-arrow className={change === null ? 'hidden' : undefined}>
                        <Arrow up={up} />
                      </span>
                      <span data-change>{percent(change)}</span>
                      {/* white/60, under the line's 94%. At /45 under 85% it measured 3.6 to 1 on the card. */}
                      <span data-change-over className="ml-[0.6em] text-[11px] text-white/60">{p.toUpperCase()}</span>
                    </span>
                  </span>
                </div>
                {/* More about the coin, shut until the row is pressed (.detail in globals.css opens
                    it on `li[data-open]`). Rendered for every row, so opening one is only a style
                    change. A small chart, then the figures. Text here can be selected; it is not a
                    handle for the drag. */}
                {/* `data-nosnippet`: every row's panel is in the page, shut, and a search engine
                    quoted their figures ("Fully diluted $980.55B. Circulating 20.12...") as the
                    site's description. Still indexed; only kept out of the quoted text. */}
                <div data-detail data-nosnippet="" className="detail">
                  <div className="min-h-0 overflow-hidden">
                    {/* The full width of the card, from under the logo: set in under the name, the
                        panel left the whole column under the logo empty. */}
                    <div className="rule-top mx-4 pt-3 pb-4 sm:mx-5">
                      {/* The price over a span of time, drawn by flip-list.tsx when the row opens,
                          and the spans to choose from (`data-range` names each). It opens on
                          a day. flip-list.tsx marks the one showing with `aria-pressed`.
                          The slot keeps its height while a chart loads, and if it fails. The
                          chips are small, in the voice of the labels under the chart, and one
                          line with the figure at the left (the row is set on its baseline).
                          Each takes a press well outside what is drawn (`after:`): on a phone
                          12px above and below and 3px either side, 45px by 40px, a finger's
                          width; with a mouse 6px above and below. */}
                      <div className="flex items-baseline gap-1.5 sm:gap-1">
                        {/* The price at the start of the chart's span (where the chart's dotted
                            line is): when that was ("24H ago", "7D ago": `data-from-when`), then the figure, both written by flip-list.tsx with
                            the change it goes with. In the panel's two voices, like the figures
                            under the chart. The label is lifted 1.5px off the shared baseline:
                            its capitals are 3px shorter than the figure's digits, and on the
                            baseline it looked sunk beside them. */}
                        <span className="mr-auto flex items-baseline gap-1.5 leading-none">
                          <span data-from-when className="relative -top-[1.5px] font-mono text-[11px] tracking-[0.02em] text-white/50">24H ago</span>
                          <span data-from className="font-sans text-[15px] font-medium text-white/95 tabular-nums" />
                        </span>
                        {RANGES.map(([file, label]) => (
                          <button key={file} type="button" data-range={file} className="relative cursor-pointer rounded-[5px] px-2 py-[5px] font-mono text-[11px] leading-none tracking-[0.04em] text-white/45 transition-colors duration-150 after:absolute after:-inset-x-[3px] after:-inset-y-3 hover:text-white/75 aria-pressed:bg-white/9 aria-pressed:text-white/95 sm:px-1.5 sm:after:inset-x-0 sm:after:-inset-y-1.5">
                            {label}
                          </button>
                        ))}
                      </div>
                      <div data-spark data-id={c.id} className="spark relative mt-3 h-[132px] sm:h-[148px]" />
                      {/* The figures, as a list: the label at the left and the figure at the right,
                          on one line, so the figures share the card's right edge with the price
                          and the change above them. Two voices only, as everywhere in a card: a
                          label in mono, dim but easy to read, and the figure in sans, near white.
                          One hairline, under the chart; the lines are told apart by their even
                          spacing (a line between each read as a settings menu). One column on
                          a wide card too. Figures only: the chart is the one drawing in a card. */}
                      <dl className="rule-top mt-2 pt-2 tabular-nums">
                        {stats.map(([label, value]) => (
                          <div key={label} className="flex h-[29px] items-center justify-between gap-4">
                            <dt className="shrink-0 font-mono text-[11px] leading-none tracking-[0.02em] text-white/50">{label}</dt>
                            <dd className="truncate font-sans text-[14px] leading-none text-white/90">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      {/* The card's last line: what can be done with the coin. Kept small, since it
                          is done once to a coin and the card is opened to read: an icon and a word
                          each, in the labels' own type and grey, together at the right edge
                          under the figures (where the card's other controls are, the spans
                          above the chart). No hairline and no box. Near white under the
                          pointer or a press, and for a pinned coin, whose pin is filled.
                          Drawn 32px tall; each takes a touch 44px tall and 10px wider than it
                          is drawn (`after:` in FOOT).
                          Pin: the coin goes above the list and stays there on later visits,
                          whatever its rank (kept.tsx); then the word is Unpin, which puts it
                          back where its rank has it.
                          Hide: off the list (flip-list.tsx; it is put back from the row above
                          the list: HiddenShelf). */}
                      <div className="mt-0.5 -mb-2 flex justify-end gap-5">
                        <KeepToggle id={c.id} kept={over.kept.includes(c)} href={home(p, null)} className={FOOT} />
                        <button type="button" data-hide className={FOOT}>
                          <svg viewBox="0 0 16 16" aria-hidden className="size-[13px]" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M2 8s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4z" />
                            <circle cx="8" cy="8" r="1.8" />
                            <path d="M3 13L13 3" />
                          </svg>
                          Hide
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </GlassCard>
              {/* The lit edge, over the glass (see .rim): the kit's own line is the same weight all
                  round. `data-glass-skip` keeps it out of what the glass draws behind itself: the kit
                  does not read CSS masks, and would paint the whole gradient across the card. */}
              <span aria-hidden data-glass-skip="" className="pointer-events-none absolute inset-0">
                <span data-glass-skip="" className="rim absolute inset-0 rounded-[20px]" />
              </span>
              {/* Hide this coin without opening it (flip-list.tsx, `[data-hide]`): a small x that
                  mirrors the rank, in the gutter on the card's other side, shown while the row
                  is hovered (.hide-x). After the card in the page, so the keyboard reaches the
                  coin first and this second. Only where there is a gutter: a phone has none,
                  and an x in the card sat over the price. There a coin is hidden from its open
                  card's last line. */}
              <button
                type="button"
                data-hide
                data-glass-skip=""
                aria-label={`Hide ${displayName(c.name)}`}
                className="hide-x absolute top-9 left-full hidden size-8 -translate-y-1/2 cursor-pointer items-center justify-start pl-3 sm:flex"
              >
                <svg viewBox="0 0 8 8" aria-hidden className="size-[9px]" fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round">
                  <path d="M1.25 1.25l5.5 5.5M6.75 1.25l-5.5 5.5" />
                </svg>
              </button>
            </li>
          )
          // After the last kept coin: a faint line, halfway to the first card of the list, so
          // a #337 above #1 reads as kept and not as a list out of order. A row of its own
          // (not part of that card), so it stays put while the kept cards are dragged into
          // another order (flip-list.tsx). The margins make it 1px of the gap, not 1px more.
          // flip-list.tsx takes it away while either side of it has no card in view (the
          // coins hidden in this browser are not known here).
          return c === lastKept && over.rest.length ? [card, <li key="kept-line" data-kept-line aria-hidden className="mx-5 mt-px -mb-[2px] h-px bg-white/9" />] : [card]
        })}
      </FlipList>
      <CapyCoin id={extra?.id ?? null} />
      {/* Below the list, in Plex Serif like the ranks and chips: what the drag does, then the
          source a notch dimmer. Two lines, so the hint is not read as part of the attribution. */}
      <div className="pt-2 text-center font-serif text-[12px] leading-relaxed font-medium tabular-nums">
        {/* How a card is picked up: straight off with a mouse, by holding it on touch, where
            a drag is the page scroll. */}
        <p className="hidden text-white/45 [@media(pointer:fine)]:block">Drag a coin up or down to see its price at another coin&apos;s market cap</p>
        <p className="hidden text-balance text-white/45 [@media(pointer:coarse)]:block">Hold a coin, then drag it up or down to see its price at another coin&apos;s market cap</p>
        <p className="text-white/30">
          Data from{' '}
          <a href="https://coinmarketcap.com/" target="_blank" rel="noreferrer" className="transition-colors hover:text-white/60">
            CoinMarketCap
          </a>
        </p>
        {/* The source, with its author's picture. One link; the picture is dimmed like the
            words until it is pointed at. The file is 96px and served as it is: the image
            optimiser sent a 24px copy, soft on a phone's screen. */}
        <p className="mt-3">
          <a
            href="https://github.com/douvy/gripto"
            target="_blank"
            rel="noreferrer"
            className="group/star inline-flex items-center gap-2 text-white/30 transition-colors hover:text-white/60"
          >
            <Image src={milady} alt="" width={20} height={20} unoptimized className="size-5 rounded-full opacity-70 transition-opacity group-hover/star:opacity-100" />
            <span className="underline decoration-white/25 decoration-1 underline-offset-[5px] transition-colors group-hover/star:decoration-white/50">Star on GitHub</span>
          </a>
        </p>
      </div>
    </>
  )
}
