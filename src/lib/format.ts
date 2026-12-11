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
  return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: v < 1 ? 4 : undefined })
}

/** A market cap, compact: $939.83B. */
export function cap(v: number): string {
  return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 })
}
