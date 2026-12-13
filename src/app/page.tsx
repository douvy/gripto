import { Suspense } from 'react'

import { Capy } from './capy'
import { CapyPeek } from './capy-peek'
import { CapyToss } from './capy-motion'
import { CoinList, CoinListLoading, DEFAULT, Fresh, MarketTotal, PeriodChips, PERIODS, type Period } from './coin-list'
import { HiddenShelf } from './hidden'
import { Search } from './search'
import { TabTitle } from './tab-title'

/** `?change=` as a period, falling back to 24h on anything unexpected. */
function parsePeriod(value: string | string[] | undefined): Period {
  return PERIODS.find((p) => p === value) ?? DEFAULT
}

export default function Page({ searchParams }: PageProps<'/'>) {
  // Reading the query makes the list dynamic; the shell around it prerenders.
  const period = searchParams.then((p) => parsePeriod(p.change))
  // `?coin=`: a coin found by search that is not in the top 100, shown above the list.
  const found = searchParams.then((p) => (typeof p.coin === 'string' && /^\d+$/.test(p.coin) ? Number(p.coin) : null))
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
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            {/* 38px drawn in 34px of room (-my): bigger, and the header no taller. */}
            {/* A button: pressed, the capy goes to look at the best performer among the cards
                on screen (capy-peek.tsx). Nothing says so. */}
            <button type="button" data-capy-peek aria-label="Find the best performer on screen" className="capy-button -my-0.5 size-[38px] shrink-0 cursor-pointer rounded-full outline-none focus-visible:ring-1 focus-visible:ring-white/35">
              <Capy className="size-full" />
            </button>
            <CapyToss />
            <CapyPeek />
            <TabTitle />
            <Suspense>
              <MarketTotal />
            </Suspense>
          </div>
          <h1 className="sr-only">gripto</h1>
          {/* Search, then the period chips. */}
          <div className="flex items-center gap-2">
            <Search />
            <Suspense>
              <PeriodChips period={period} found={found} />
            </Suspense>
          </div>
        </header>
        {/* Keeps the prices fresh, and says so under the header when they are not (refresh.tsx):
            nothing, almost always. */}
        <Suspense>
          <Fresh />
        </Suspense>
      </div>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-5 pb-8 sm:pt-6 sm:pb-12">
        {/* The coins this visitor has hidden, to be put back: nothing unless there are any. */}
        <HiddenShelf />
        <Suspense fallback={<CoinListLoading />}>
          <CoinList period={period} found={found} />
        </Suspense>
      </main>
    </>
  )
}
