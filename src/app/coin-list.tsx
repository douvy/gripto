import Image from 'next/image'

import { GlassCard } from '@/components/liquid-glass'
import { getTopCaps } from '@/lib/coins'

const price = (v: number) =>
  v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: v < 1 ? 4 : undefined })
const cap = (v: number) =>
  v.toLocaleString('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 })

// Lit grey glass. The kit's card ships with its light off (`light: 0`): a frosted panel, which
// over a smooth gradient reads as a flat fill. `light: 1` turns the kit's own lighting on: the
// lit bevel at the rim, inner shading and reflection. The tint is a thin mid-grey (the kit's is
// 0.62 of charcoal #282828) and what shows through is partly drained of colour (the kit's 1.5
// makes it more vivid), so the cards read as grey glass on the blue field, not blue panels.
// Keep the tint colour this dark or darker: from about #8a8d93 up the kit treats the glass as
// light, and turns the text dark and the rim line off.
// These only apply where the WebGL glass draws; the kit's CSS fallback keeps its own charcoal.
const TINT = 0.22
const OPTICS = { saturation: 0.85, light: 1, rimWidth: 0.55, bevel: 0.5, dark: { tintColor: '#7c7f85', borderAlpha: 0.4 } }
// The kit's own drop shadow is 8% black, made for light pages; on navy it needs more to lift the card.
const LIFT = 'shadow-[0_14px_32px_rgb(3_8_30/0.35)]'

export async function CoinList({ count }: { count: Promise<number> }) {
  const [{ coins, fetchedAt }, n] = await Promise.all([getTopCaps(), count])
  const time = new Date(fetchedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
  return (
    <>
      <ol className="flex flex-col gap-2.5">
        {coins.slice(0, n).map((c) => {
          const q = c.quote.USD
          const up = q.percent_change_24h >= 0
          return (
            <li key={c.id}>
              <GlassCard tint={TINT} optics={OPTICS} className={`h-[68px] rounded-[22px] ${LIFT}`}>
                {/* One coin per row; the columns line up down the list. The whole row is the link.
                    The price is the large number; the market cap, which sets the order, is the quiet
                    column beside it. On a phone the cap moves under the name, after the symbol. */}
                <a
                  href={`https://coinmarketcap.com/currencies/${c.slug}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="grid h-full grid-cols-[1.25rem_minmax(0,1fr)_3.75rem_7.5rem] items-center gap-2.5 px-4 tabular-nums sm:grid-cols-[1.75rem_minmax(0,1fr)_6rem_5rem_9.5rem] sm:gap-4 sm:px-5"
                >
                  <span className="text-[13px] font-semibold opacity-50">{c.rank}</span>
                  <span className="flex min-w-0 items-center gap-3">
                    <Image
                      src={`https://s2.coinmarketcap.com/static/img/coins/64x64/${c.id}.png`}
                      alt=""
                      width={32}
                      height={32}
                      unoptimized
                      className="size-8 shrink-0 rounded-full"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] leading-tight font-semibold">{c.name}</span>
                      <span className="block truncate text-[12px] leading-tight font-medium opacity-60">
                        {c.symbol}
                        <span className="sm:hidden"> · {cap(q.market_cap)}</span>
                      </span>
                    </span>
                  </span>
                  <span className="hidden text-right text-[13px] font-medium opacity-60 sm:block">{cap(q.market_cap)}</span>
                  <span className={`text-right text-[12px] font-semibold sm:text-[13px] ${up ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {up ? '+' : ''}
                    {q.percent_change_24h.toFixed(2)}%
                  </span>
                  <span className="text-right text-[17px] leading-none font-light tracking-[-0.03em] sm:text-[22px]">
                    {price(q.price)}
                  </span>
                </a>
              </GlassCard>
            </li>
          )
        })}
      </ol>
      <p className="pt-2 text-center text-xs opacity-50">CoinMarketCap data, {time} UTC</p>
    </>
  )
}
