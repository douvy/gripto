import { Suspense } from 'react'

import { Capy } from './capy'
import { CapyToss } from './capy-motion'
import { CoinList, DEFAULT, MarketTotal, PeriodChips, PERIODS, type Period } from './coin-list'

/** `?change=` as a period, falling back to 24h on anything unexpected. */
function parsePeriod(value: string | string[] | undefined): Period {
  return PERIODS.find((p) => p === value) ?? DEFAULT
}

export default function Page({ searchParams }: PageProps<'/'>) {
  // Reading the query makes the list dynamic; the shell around it prerenders.
  const period = searchParams.then((p) => parsePeriod(p.change))
  return (
    <>
      {/* The header stays at the top while the list scrolls under it, with a hairline under
          it. Full width, so the line crosses the window and the rank numbers in the gutter
          pass under the bar too.
          `data-glass-skip`: the cards' glass draws a picture of the page around it, and a bar
          that stays put while they move would be painted into it. */}
      <div data-glass-skip="" className="topbar sticky top-0 z-30 w-full">
        <header className="mx-auto flex w-full max-w-xl items-center justify-between px-4 py-2.5 sm:py-3">
          {/* Logo, then the total market cap once it has loaded (nothing holds its place: the
              chips are pinned to the right either way). */}
          <div className="flex min-w-0 items-center gap-2.5">
            <Capy className="size-10 shrink-0" />
            <CapyToss />
            <Suspense>
              <MarketTotal />
            </Suspense>
          </div>
          <h1 className="sr-only">gripto</h1>
          <Suspense>
            <PeriodChips period={period} />
          </Suspense>
        </header>
      </div>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-5 pb-8 sm:pt-6 sm:pb-12">
        <Suspense fallback={<p className="text-sm text-white/50">Loading coins…</p>}>
          <CoinList period={period} />
        </Suspense>
      </main>
    </>
  )
}
