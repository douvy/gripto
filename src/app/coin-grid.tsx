import Image from 'next/image'

import { GlassCard } from '@/components/liquid-glass'
import { getTopCaps } from '@/lib/coins'

const price = (v: number) =>
  v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: v < 1 ? 4 : undefined })
const cap = (v: number) =>
  v.toLocaleString('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 })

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
              <GlassCard className="h-full">
                {/* The whole card is the link; the market cap is the number the page is about. */}
                <a
                  href={`https://coinmarketcap.com/currencies/${c.slug}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-full flex-col gap-6 p-4 tabular-nums"
                >
                  <div className="flex items-center gap-2.5">
                    <Image
                      src={`https://s2.coinmarketcap.com/static/img/coins/64x64/${c.id}.png`}
                      alt=""
                      width={32}
                      height={32}
                      unoptimized
                      className="size-8 rounded-full"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-tight font-semibold">{c.symbol}</p>
                      <p className="truncate text-xs leading-tight opacity-60">{c.name}</p>
                    </div>
                    <span className="self-start text-xs font-medium opacity-50">{c.rank}</span>
                  </div>
                  <div className="mt-auto">
                    <p className="text-2xl leading-none font-light tracking-tight">{cap(q.market_cap)}</p>
                    <p className="mt-2 flex justify-between gap-2 text-xs font-medium">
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
