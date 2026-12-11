import Image from 'next/image'
import { Suspense } from 'react'

import { CoinList, DEFAULT, SIZES, SizeChips } from './coin-list'
import logo from './icon.svg'

/** `?top=` as a row count, falling back to the default on anything unexpected. */
function parseTop(value: string | string[] | undefined): number {
  const n = Number(value)
  return SIZES.includes(n) ? n : DEFAULT
}

export default function Page({ searchParams }: PageProps<'/'>) {
  // Reading the query makes the list dynamic; the shell around it prerenders.
  const count = searchParams.then((p) => parseTop(p.top))
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-8 sm:py-12">
      <header className="flex items-center justify-between">
        {/* The same file is the favicon (app/icon.svg). */}
        <Image src={logo} alt="" width={44} height={44} unoptimized className="size-11" />
        <h1 className="sr-only">topcaps</h1>
        <Suspense>
          <SizeChips count={count} />
        </Suspense>
      </header>
      <Suspense fallback={<p className="text-sm text-white/50">Loading coins…</p>}>
        <CoinList count={count} />
      </Suspense>
    </main>
  )
}
