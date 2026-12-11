import Image from 'next/image'
import Link from 'next/link'
import { Suspense } from 'react'

import { GlassCard } from '@/components/liquid-glass'
import { MAX } from '@/lib/coins'

import { CoinList } from './coin-list'
import logo from './icon.svg'

const SIZES = [10, 25, MAX]
const DEFAULT = 25

/** `?top=` as a card count, falling back to the default on anything unexpected. */
function parseTop(value: string | string[] | undefined): number {
  const n = Number(value)
  return SIZES.includes(n) ? n : DEFAULT
}

async function SizeToggle({ count }: { count: Promise<number> }) {
  const n = await count
  return (
    <GlassCard className="rounded-full p-1">
      <nav aria-label="How many coins" className="flex text-sm font-semibold tabular-nums">
        {SIZES.map((size) => (
          <Link
            key={size}
            href={size === DEFAULT ? '/' : `/?top=${size}`}
            aria-current={size === n ? 'page' : undefined}
            className="rounded-full px-3.5 py-1 opacity-60 hover:opacity-100 aria-[current]:bg-white/15 aria-[current]:opacity-100"
          >
            {size}
          </Link>
        ))}
      </nav>
    </GlassCard>
  )
}

export default function Page({ searchParams }: PageProps<'/'>) {
  // Reading the query makes the toggle and list dynamic; the shell around them prerenders.
  const count = searchParams.then((p) => parseTop(p.top))
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex items-center justify-between gap-4">
        {/* The logo stands in for the name; the heading stays for screen readers. The same
            file is the favicon (app/icon.svg). */}
        <Image src={logo} alt="" width={52} height={52} unoptimized className="size-13" />
        <h1 className="sr-only">topcaps</h1>
        <Suspense>
          <SizeToggle count={count} />
        </Suspense>
      </header>

      <Suspense fallback={<p className="text-sm opacity-60">Loading coins…</p>}>
        <CoinList count={count} />
      </Suspense>
    </main>
  )
}
