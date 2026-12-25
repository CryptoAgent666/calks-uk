// "1 in N" chances and percentages: the converter on the probability page and its table.

// Significant digits, never scientific notation, so 1 in 45 million reads 0.00000222%
export function fmtPercent(p: number): string {
  const pct = p * 100
  if (pct === 0) return '0%'
  const digits = pct >= 1 ? 2 : Math.min(20, 2 - Math.floor(Math.log10(pct)))
  return `${pct.toLocaleString('en-GB', { maximumFractionDigits: digits })}%`
}

export function fmtOneIn(p: number): string {
  const n = 1 / p
  return `1 in ${n.toLocaleString('en-GB', { maximumFractionDigits: n < 100 ? 2 : 0 })}`
}

// Chance of at least one success in a number of independent tries
export function atLeastOnce(p: number, tries: number): number {
  return -Math.expm1(tries * Math.log1p(-p))
}

const TABLE_ODDS = [2, 3, 4, 5, 6, 10, 20, 30, 50, 52, 100, 200, 500, 1_000, 5_000, 10_000, 13_000, 50_000, 100_000, 137_500, 1_000_000]

export function chanceTableHtml(): string {
  const rows = TABLE_ODDS.map((n) => {
    const once = atLeastOnce(1 / n, 100)
    return `<tr><td>1 in ${n.toLocaleString('en-GB')}</td><td>${fmtPercent(1 / n)}</td><td>${once > 0.9999 ? 'over 99.99%' : fmtPercent(once)}</td></tr>`
  })
  return `<table><thead><tr><th>Chance</th><th>As a percentage</th><th>At least once in 100 tries</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
}
