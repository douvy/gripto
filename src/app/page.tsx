import Image from 'next/image'
import { Suspense } from 'react'

import { CoinList, DEFAULT, PeriodChips, PERIODS, type Period } from './coin-list'
import logo from './icon.svg'

/** `?change=` as a period, falling back to 24h on anything unexpected. */
function parsePeriod(value: string | string[] | undefined): Period {
  return PERIODS.find((p) => p === value) ?? DEFAULT
}

export default function Page({ searchParams }: PageProps<'/'>) {
  // Reading the query makes the list dynamic; the shell around it prerenders.
  const period = searchParams.then((p) => parsePeriod(p.change))
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-8 sm:py-12">
      <header className="flex items-center justify-between">
        {/* The same file is the favicon (app/icon.svg). */}
        <Image src={logo} alt="" width={44} height={44} unoptimized className="size-11" />
        <h1 className="sr-only">topcaps</h1>
        <Suspense>
          <PeriodChips period={period} />
        </Suspense>
      </header>
      <Suspense fallback={<p className="text-sm text-white/50">Loading coins…</p>}>
        <CoinList period={period} />
      </Suspense>
    </main>
  )
}
