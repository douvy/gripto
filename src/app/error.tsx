'use client' // Error boundaries must be Client Components

/**
 * Shown in place of the list when it cannot be loaded: CoinMarketCap is down, or the month's
 * credits are spent. Without this file the visitor gets the framework's bare error page.
 */
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="py-16 text-center font-serif text-[13px] font-medium">
      <p className="text-white/60">Prices are not loading right now.</p>
      <button type="button" onClick={() => retry()} className="mt-3 cursor-pointer rounded-md border border-b-[2.5px] border-white/12 bg-white/6 px-3 py-1.5 text-white/90 hover:bg-white/10">
        Try again
      </button>
    </div>
  )
}
