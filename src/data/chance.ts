// "1 in N" chances and percentages: the converter on the probability page and its table.

// Significant digits, never scientific notation, so 1 in 45 million reads 0.00000222%
export function fmtPercent(p: number): string {
  const pct = p * 100
  if (pct === 0) return '0%'
  // Rounding must never turn a near certainty into 100%, or a tiny chance into 0%
  if (p < 1 && pct > 99.99) return 'over 99.99%'
  if (pct < 1e-12) {
    const [mantissa, exponent] = pct.toExponential(2).split('e')
    return `${mantissa} × 10^${Number(exponent)}%`
  }
  const digits = pct >= 1 ? 2 : 2 - Math.floor(Math.log10(pct))
  return `${pct.toLocaleString('en-GB', { maximumFractionDigits: digits })}%`
}

export function fmtOneIn(p: number): string {
  const n = 1 / p
  const digits = p < 1 && n < 1.01 ? 6 : n < 100 ? 2 : 0
  return `1 in ${n.toLocaleString('en-GB', { maximumFractionDigits: digits })}`
}

// Reads a chance the way people write it: "13,000", "13k", "1 in 13,000", "1:137,500", "1/52",
// "3 in 1000", "0.05%". Returns a probability, or null when it is not a possible chance.
export type ChanceMode = 'oneIn' | 'percent' | 'decimal'
const SCALE: Record<string, number> = { k: 1e3, m: 1e6, bn: 1e9 }
function readNumber(text: string): number {
  const m = text.match(/^(\d+\.?\d*|\.\d+)(k|m|bn)?$/)
  return m ? Number(m[1]) * (m[2] ? SCALE[m[2]] : 1) : NaN
}
export function parseChance(value: string, mode: ChanceMode): number | null {
  const text = value.toLowerCase().replace(/[,\s]|chances?/g, '')
  const ratio = text.match(/^([^a-z:/]+)(?:in|outof|:|\/)(.+)$/)
  if (ratio) {
    const a = readNumber(ratio[1])
    const b = readNumber(ratio[2])
    return a > 0 && b >= a ? a / b : null
  }
  const isPercent = mode === 'percent' || text.endsWith('%')
  const n = readNumber(text.replace(/%$/, ''))
  if (isPercent) return n > 0 && n <= 100 ? n / 100 : null
  if (mode === 'decimal') return n > 0 && n <= 1 ? n : null
  return n >= 1 && isFinite(n) ? 1 / n : null
}

// The same chance several times in a row, as "1 in N". Works in logs, because p^N soon underflows.
export function inARow(p: number, times: number): string {
  if (p === 1) return 'certain'
  const log10 = -times * Math.log10(p)
  if (log10 > 30) return 'rarer than 1 in 10^30'
  if (log10 < 15) return fmtOneIn(Math.pow(p, times))
  return `1 in ${(10 ** (log10 % 1)).toFixed(2)} × 10^${Math.floor(log10)}`
}

// "How rare is that?": the nearest run of heads, and the tries for an even chance of one success
export function howRare(p: number): string | null {
  const heads = Math.round(-Math.log2(p))
  if (heads < 3 || heads > 40) return null
  const tries = Math.ceil(Math.log(0.5) / Math.log1p(-p))
  return `A ${fmtOneIn(p)} chance is about as rare as tossing ${heads} heads in a row (1 in ${(2 ** heads).toLocaleString('en-GB')}). It takes about ${tries.toLocaleString('en-GB', { maximumSignificantDigits: 3 })} tries to have an even chance of seeing it at least once.`
}

// Chance of at least one success in a number of independent tries
export function atLeastOnce(p: number, tries: number): number {
  return -Math.expm1(tries * Math.log1p(-p))
}

const TABLE_ODDS = [2, 3, 4, 5, 6, 10, 20, 30, 50, 52, 100, 200, 500, 1_000, 5_000, 10_000, 13_000, 50_000, 68_750, 100_000, 137_500, 1_000_000]

export function chanceTableHtml(): string {
  const rows = TABLE_ODDS.map((n) => {
    const once = atLeastOnce(1 / n, 100)
    return `<tr><td>1 in ${n.toLocaleString('en-GB')}</td><td>${fmtPercent(1 / n)}</td><td>${once > 0.9999 ? 'over 99.99%' : fmtPercent(once)}</td></tr>`
  })
  return `<table><thead><tr><th>Chance</th><th>As a percentage</th><th>At least once in 100 tries</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
}
