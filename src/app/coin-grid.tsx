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
// These only apply where the WebGL glass draws; the kit's CSS fallback keeps its own charcoal.
const TINT = 0.36
const OPTICS = { saturation: 0.6, light: 1, dark: { tintColor: '#7c7f85', borderAlpha: 0.5 } }
// The kit's own drop shadow is 8% black, made for light pages; on navy it needs more to lift the card.
const LIFT = 'shadow-[0_14px_32px_rgb(3_8_30/0.35)]'

export async function CoinGrid({ count }: { count: Promise<number> }) {
  const [{ coins, fetchedAt }, n] = await Promise.all([getTopCaps(), count])
  const time = new Date(fetchedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
  return (
    <>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {coins.slice(0, n).map((c) => {
          const q = c.quote.USD
          const up = q.percent_change_24h >= 0
          return (
            <li key={c.id} className="min-w-0">
              <GlassCard tint={TINT} optics={OPTICS} className={`h-44 ${LIFT}`}>
                {/* Laid out like the kit's widget cards: label, one large light numeral, details at the foot.
                    The whole card is the link; the market cap is the number the page is about. */}
                <a
                  href={`https://coinmarketcap.com/currencies/${c.slug}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-full flex-col justify-between p-4 tabular-nums"
                >
                  <div>
                    <p className="flex justify-between text-[13px] font-semibold">
                      <span>{c.symbol}</span>
                      <span className="opacity-50">{c.rank}</span>
                    </p>
                    <p className="mt-1 text-[28px] leading-none font-light tracking-[-0.04em] sm:text-[34px]">
                      {cap(q.market_cap)}
                    </p>
                  </div>
                  <div className="text-[12px] leading-snug font-semibold">
                    <Image
                      src={`https://s2.coinmarketcap.com/static/img/coins/64x64/${c.id}.png`}
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="mb-1.5 size-5 rounded-full"
                    />
                    <p className="truncate">{c.name}</p>
                    <p className="flex justify-between gap-2">
                      <span className="opacity-60">{price(q.price)}</span>
                      <span className={up ? 'text-emerald-300' : 'text-rose-300'}>
                        {up ? '+' : ''}
                        {q.percent_change_24h.toFixed(2)}%
                      </span>
                    </p>
                  </div>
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
