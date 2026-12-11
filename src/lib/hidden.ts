// Coins the visitor has thrown off the list (flip-list.tsx): their CoinMarketCap ids, kept in
// this browser only. A hidden coin's card is still rendered, by the server, like any other; a
// style rule takes it out. So nothing about the list depends on who is looking, and the ranks
// of the cards that are left stay the true ones.

/** Where the ids are kept, in localStorage: a JSON array of numbers. */
export const HIDDEN_KEY = 'gripto:hidden'
/** The id of the <style> element that holds the rule. */
export const HIDDEN_STYLE = 'hidden-coins'

/** The stored value as ids. Anything unexpected (hand-edited, another version's) is no ids. */
export function parseHidden(raw: string | null): number[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]')
    if (!Array.isArray(value)) return []
    return [...new Set(value.filter((n): n is number => Number.isInteger(n) && n > 0))]
  } catch {
    return []
  }
}

/** The class of the row above the list that the hidden coins are put back from (hidden.tsx). */
export const HIDDEN_SHELF = 'hidden-shelf'

/**
 * The rule that takes those coins' cards out of the list (`li[data-id]`, coin-list.tsx), and
 * the one that shows the row they are put back from. That row is in the page either way,
 * not shown: its room is made by this rule, before paint, so the list does not move down
 * when the row's contents arrive.
 */
export function hiddenCss(ids: number[]): string {
  return ids.length ? `${ids.map((id) => `li[data-id="${id}"]`).join(',')}{display:none}.${HIDDEN_SHELF}{display:flex}` : ''
}

/**
 * The same, as a script for the top of <body> (layout.tsx): it runs before the list arrives,
 * so a hidden card is never painted and then removed. Plain old JavaScript, written out: it
 * is not compiled. It must agree with the two functions above (hidden.test.ts runs it).
 */
export const HIDDEN_BOOT = `(function(){try{var v=JSON.parse(localStorage.getItem(${JSON.stringify(HIDDEN_KEY)})||'[]');if(!Array.isArray(v))return;var seen={},ids=[];for(var i=0;i<v.length;i++){var n=v[i];if(typeof n==='number'&&n>0&&n%1===0&&!seen[n]){seen[n]=1;ids.push(n)}}if(!ids.length)return;var s=document.createElement('style');s.id=${JSON.stringify(HIDDEN_STYLE)};s.textContent=ids.map(function(n){return 'li[data-id="'+n+'"]'}).join(',')+'{display:none}.${HIDDEN_SHELF}{display:flex}';document.head.appendChild(s)}catch(e){}})()`
