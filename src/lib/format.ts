const SUB = '₀₁₂₃₄₅₆₇₈₉'

/**
 * A price in dollars. Below $0.0001 the run of zeros after the point is written as a count:
 * $0.000003243 becomes $0.0₅3243 (five zeros, then 3243). The long form is wider than a
 * phone row has room for, and the zeros are hard to count by eye.
 */
export function price(v: number): string {
  if (v > 0 && v < 0.0001) {
    const [mantissa, exp] = v.toExponential(3).split('e')
    const zeros = -Number(exp) - 1
    const sub = [...String(zeros)].map((d) => SUB[Number(d)]).join('')
    return `$0.0${sub}${mantissa.replace('.', '')}`
  }
  const s = v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: v < 1 ? 4 : undefined })
  // 0.99996 rounds to four figures as "1", which a stablecoin under its peg is not: cut, not rounded.
  return s === '$1' ? '$0.9999' : s
}

/**
 * What the page says about prices that are `ms` old, when it has to: nothing under ten minutes
 * (they are fetched every five, so up to that is the ordinary case), then their age in whole
 * minutes, then in whole hours. Rounded down: never older than said.
 */
export function stale(ms: number): string | null {
  const min = Math.floor(ms / 60_000)
  if (min < 10) return null
  return min < 60 ? `Prices from ${min} min ago` : `Prices from ${Math.floor(min / 60)} hr ago`
}

/**
 * What the browser's tab says of a coin while the page is out of sight (tab-title.tsx), as a
 * ticker reads: "BTC $47,955.97 ↗ 0.46%". The ticker first: the tab shows whichever coin was
 * open, and a crowded tab strip cuts a title short from the end, so what is lost is the tail
 * of the change, not which coin it is. The change is over 24 hours, with the cards' own
 * arrow; none where there is no figure.
 */
export function tabTitle(c: { symbol: string; price: number; change: number | null }): string {
  const move = c.change === null ? '' : ` ${rising(c.change) ? '↗' : '↘'} ${percent(c.change)}`
  return `${c.symbol} ${price(c.price)}${move}`
}

/**
 * Which way a price went between two readings, as the page writes it: a change too small to
 * alter the written figure is no change to a reader (null).
 */
export function moved(before: number, after: number): 'up' | 'down' | null {
  if (!Number.isFinite(before) || !Number.isFinite(after) || price(before) === price(after)) return null
  return after > before ? 'up' : 'down'
}

/**
 * Which characters of a newly written price turn over, like the wheels of a counter, when it
 * replaces `before`: for each character of `after`, the one it takes the place of, or null if
 * it stays as it is. $48,094.59 to $48,096.32 turns three wheels (4, 5 and 9); the rest,
 * the point among them, do not move.
 * When the two are not the same length ($9.98 to $10.02) the places no longer line up from
 * the left: every digit turns, each taking the place of the one as far from the right ('' if
 * there was none).
 */
export function rolled(before: string, after: string): (string | null)[] {
  const was = [...before]
  const now = [...after]
  if (was.length === now.length) return now.map((ch, i) => (ch === was[i] ? null : was[i]))
  const shift = was.length - now.length
  const digit = /\d/
  return now.map((ch, i) => (digit.test(ch) ? (digit.test(was[i + shift] ?? '') ? was[i + shift] : '') : null))
}

/**
 * Whether a change in percent is shown as a rise (green, arrow up). A fall too small to be
 * written, -0.004% as "0.00%", is not shown as a fall: a red 0.00% reads as a mistake.
 */
export function rising(pct: number): boolean {
  return pct.toFixed(2) === '-0.00' || pct >= 0
}

/**
 * A change in percent, without its sign (the arrow and the colour say which way): 1.23%. A
 * dash where there is no figure (a coin listed for less than the period has none): written
 * as 0.00% it would read as a coin that did not move.
 */
export function percent(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return '—'
  return `${Math.abs(pct).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
}

/**
 * A change where several stand side by side (an open card's line of them): as `percent`
 * writes it, to three figures, so that a large one is no wider than a small one: 3.69%,
 * 13.7%, 134%. (Past a thousand percent it is whole: 1,235%.) With two decimals throughout,
 * five of them did not fit a 360px phone on a day when each was in double figures.
 */
export function brief(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return '—'
  const v = Math.abs(pct)
  // (Just under each step, so that nothing rounds up into a wider figure: 9.996 is 10.0%.)
  const digits = v < 9.995 ? 2 : v < 99.95 ? 1 : 0
  return `${v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`
}

/** How far a price is from a mark, in words, to one decimal: "59.8% below", "1.7% above". */
export function away(pct: number, word: 'above' | 'below'): string {
  return `${Math.abs(pct).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% ${word}`
}

/** A market cap, compact: $939.83B. */
export function cap(v: number): string {
  // The minimum is spelled out: left to the default, the server's Node dropped a trailing zero
  // ($175.6B) where this machine's kept it ($175.60B).
  return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', notation: 'compact', minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** A count of coins, compact: 20.12M. Thousands and below are written out: 1,900. */
export function amount(v: number): string {
  if (v < 100_000) return Math.round(v).toLocaleString('en-US')
  return v.toLocaleString('en-US', { notation: 'compact', minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** A count of coins with no zeros it does not need: 757.2M, 1B, 21M (but 20.12M, and 1,900). */
export function trim(v: number): string {
  return amount(v)
    .replace(/(\.\d*?)0+(?=[A-Za-z]?$)/, '$1')
    .replace(/\.(?=[A-Za-z]?$)/, '')
}

// CoinMarketCap's name, where it is not what people call the coin.
const NAMES: Record<string, string> = {
  'UNUS SED LEO': 'LEO',
  // The ticker is beside it on the card. Search still finds it by typing usdt (the symbol).
  'Tether USDt': 'Tether',
  'Ethena USDe': 'Ethena',
}

/**
 * A coin's name as search lists it and matches it: CoinMarketCap's, note in brackets and all
 * ("Gram (prev. Toncoin)" is found by typing toncoin), but for the few it names oddly.
 */
export function listedName(name: string): string {
  return NAMES[name] ?? name
}

/**
 * The name to show on a coin's card. CoinMarketCap's note in brackets after a name ("Gram (prev.
 * Toncoin)", "BitTorrent [New]") is dropped: the ticker beside the name tells coins apart, and
 * search still goes by the full name (listedName). Kept when what is left has no Latin letter or digit
 * ("牛来 (Niu Lai)"): the note is then the name most readers can say.
 */
export function displayName(name: string): string {
  if (NAMES[name]) return NAMES[name]
  const bare = name.replace(/\s*[([][^)\]]*[)\]]\s*$/, '')
  return /[a-z0-9]/i.test(bare) ? bare : name
}

/**
 * When a point of a chart was, as its label says it: a time of day on a day's chart
 * ("3:40 PM"), the day and the hour on a week's ("Dec 4, 3 PM"), the day on a longer one
 * ("Dec 4"), with the year when it is not `today`'s ("Dec 20, 2025"). In the reader's own
 * time zone unless one is given.
 */
export function when(ms: number, span: string, today: number, timeZone?: string): string {
  const say = (o: Intl.DateTimeFormatOptions) => new Date(ms).toLocaleString('en-US', { timeZone, ...o })
  if (span === '1d') return say({ hour: 'numeric', minute: '2-digit' })
  if (span === '7d') return say({ month: 'short', day: 'numeric', hour: 'numeric' })
  const year = (t: number) => new Date(t).toLocaleString('en-US', { timeZone, year: 'numeric' })
  return say({ month: 'short', day: 'numeric', year: year(ms) === year(today) ? undefined : 'numeric' })
}
