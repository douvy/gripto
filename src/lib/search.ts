/** What search knows of a coin: enough to find it and to show it as a result. */
export type Hit = {
  id: number
  name: string
  symbol: string
  rank: number
  price: number
  /** Its change over 24 hours, in percent. */
  change: number | null
}

/**
 * The coins that match what was typed, best first: the ticker itself, then tickers and names
 * that begin with it, then a later word of the name that does, then anywhere inside. Equal
 * matches go by rank. Nothing typed: the list from the top.
 */
export function search(coins: Hit[], typed: string, limit = 30): Hit[] {
  const q = typed.trim().toLowerCase()
  if (!q) return coins.slice(0, limit)
  const score = (c: Hit) => {
    const symbol = c.symbol.toLowerCase()
    const name = c.name.toLowerCase()
    if (symbol === q) return 0
    if (symbol.startsWith(q) || name.startsWith(q)) return 1
    if (name.split(/\s+/).some((w) => w.startsWith(q))) return 2
    if (symbol.includes(q) || name.includes(q)) return 3
    return -1
  }
  return coins
    .map((c) => ({ c, s: score(c) }))
    .filter((m) => m.s >= 0)
    .sort((a, b) => a.s - b.s || a.c.rank - b.c.rank)
    .slice(0, limit)
    .map((m) => m.c)
}

/**
 * Where what was typed is in a piece of text, as [from, to), or null: the letters a result
 * lights, to say why it was found ("eth" in Tether).
 */
export function matched(text: string, typed: string): [number, number] | null {
  const q = typed.trim().toLowerCase()
  const at = q ? text.toLowerCase().indexOf(q) : -1
  return at < 0 ? null : [at, at + q.length]
}
