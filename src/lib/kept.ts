// Coins that the visitor has chosen to keep above the list ("Keep", in an open card and
// under a coin that search found). Their CoinMarketCap ids, in a cookie rather than in
// localStorage like the hidden coins (hidden.ts): a kept coin's card is not in the page unless
// the server puts it there, so the server has to be told. Ids only, first-party, this browser.

/** The cookie's name. Its value is the ids joined by dots: `24478.5994`. */
export const KEPT_COOKIE = 'gripto-kept'
/** How many coins can be kept: the cards above the list are for a handful. */
export const KEPT_MAX = 12

/** The cookie's value as ids. Anything unexpected (hand-edited, another version's) is no ids. */
export function parseKept(raw: string | undefined | null): number[] {
  if (!raw) return []
  const ids = raw
    .split('.')
    .filter((part) => /^\d+$/.test(part))
    .map(Number)
    .filter((n) => Number.isSafeInteger(n) && n > 0)
  return [...new Set(ids)].slice(0, KEPT_MAX)
}

/** The ids with one more kept (the oldest is dropped past the limit), or with one let go. */
export function withKept(ids: number[], id: number): number[] {
  return ids.includes(id) ? ids : [...ids, id].slice(-KEPT_MAX)
}
export function withoutKept(ids: number[], id: number): number[] {
  return ids.filter((n) => n !== id)
}
/** The ids with `id` moved to where `to` is: dropped on a coin below it, it goes after that coin; above, before. */
export function withMoved(ids: number[], id: number, to: number): number[] {
  const at = ids.indexOf(to)
  if (at < 0 || !ids.includes(id) || id === to) return ids
  const rest = ids.filter((n) => n !== id)
  return [...rest.slice(0, at), id, ...rest.slice(at)]
}

/** What to assign to `document.cookie` to store the ids for a year (or to drop the cookie, for none). */
export function keptCookie(ids: number[], secure: boolean): string {
  const age = ids.length ? 60 * 60 * 24 * 365 : 0
  return `${KEPT_COOKIE}=${ids.join('.')}; Path=/; Max-Age=${age}; SameSite=Lax${secure ? '; Secure' : ''}`
}

/** The id of the style element the boot script adds (below). */
export const KEPT_STYLE = 'kept-boot'

/**
 * What the empty cards shown while the list loads (CoinListLoading) need to be told when `n`
 * coins are pinned: the first `n` slim ones are shown (the last of them is the foot of the
 * panel they make: globals.css, `.ghost-pin`), as is the room for the line of words under
 * them, and the line at the top of the page is not. Only the loading state: once the
 * list is there the page goes by the list itself (globals.css).
 */
export function keptCss(n: number): string {
  return n ? `.ghost-pin:nth-child(-n+${n}),.ghost-bar{display:block}.ghost-pin{--n:${n}}.ghost-pin:nth-child(${n}){--foot:16px;--rim-foot:0px;--lip:block}main:has(.ghosts)>.bar-top{display:none}` : ''
}

/**
 * The same, as a script for the top of <body> (layout.tsx), like HIDDEN_BOOT (hidden.ts): the
 * server cannot read the cookie for the part of the page it sends before the list. Plain old
 * JavaScript, written out. It must agree with parseKept and keptCss (kept.test.ts runs it).
 */
export const KEPT_BOOT = `(function(){try{var m=document.cookie.match(/(?:^|; )${KEPT_COOKIE}=([^;]*)/);if(!m)return;var p=m[1].split('.'),seen={},n=0;for(var i=0;i<p.length;i++){var s=p[i];if(/^\\d+$/.test(s)&&+s>0&&+s<=9007199254740991&&!seen[+s]){seen[+s]=1;n++}}if(n>${KEPT_MAX})n=${KEPT_MAX};if(!n)return;var e=document.createElement('style');e.id=${JSON.stringify(KEPT_STYLE)};e.textContent='.ghost-pin:nth-child(-n+'+n+'),.ghost-bar{display:block}.ghost-pin{--n:'+n+'}.ghost-pin:nth-child('+n+'){--foot:16px;--rim-foot:0px;--lip:block}main:has(.ghosts)>.bar-top{display:none}';document.head.appendChild(e)}catch(e){}})()`

type Ranked = { id: number }

/**
 * The page's cards, in order: the coin search has just found (if it is from outside the list
 * and not kept: it is the one with Keep and Clear under it), then the kept coins, in the order
 * they are kept in (the order they were kept, until they are dragged into another), then the
 * rest of the list.
 *
 * Any coin can be kept, one of the list too: it is then above the list and not in it, so no
 * card is there twice, and it stays above whatever its rank becomes. A kept coin that `all`
 * no longer has (it fell past the last rank that is fetched) is left out, and stays kept.
 */
export function above<T extends Ranked>(top: T[], all: T[], kept: number[], found: number | null): { found: T | undefined; kept: T[]; rest: T[] } {
  const inTop = new Set(top.map((c) => c.id))
  const coins = kept.flatMap((id) => all.find((c) => c.id === id) ?? [])
  const isKept = new Set(coins.map((c) => c.id))
  return {
    found: found !== null && !isKept.has(found) && !inTop.has(found) ? all.find((c) => c.id === found) : undefined,
    kept: coins,
    rest: top.filter((c) => !isKept.has(c.id)),
  }
}

/** The order of the list under the pinned coins: by market cap (null), or by the change shown. */
export const SORTS = ['gain', 'loss'] as const
export type Sort = (typeof SORTS)[number] | null

/**
 * The list ordered by each coin's change over the period shown: the biggest gain first
 * (`gain`), or the biggest loss first (`loss`). Coins with the same change keep the order
 * they came in (market cap), and one with no figure goes last either way.
 */
export function movers<T>(coins: T[], change: (c: T) => number | null, first: 'gain' | 'loss'): T[] {
  const sign = first === 'gain' ? -1 : 1
  return coins
    .map((c) => [c, change(c)] as const)
    .sort(([, a], [, b]) => (a === null || b === null ? Number(a === null) - Number(b === null) : sign * (a - b)))
    .map(([c]) => c)
}
