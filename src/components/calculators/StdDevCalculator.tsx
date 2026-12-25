import { useState, useMemo } from 'react'

// Strict parse: a token is either a whole number or it is reported as ignored,
// so "12abc" is never quietly read as 12. A leading £ or $, a trailing % and the
// typographic minus that web pages and Word use are accepted.
export function parseValues(input: string) {
  const tokens = input.replace(/[\u2212\u2013](?=[\d.])/g, '-').split(/[,;\s]+/).filter(Boolean)
  const numbers: number[] = []
  const ignored: string[] = []
  for (const t of tokens) {
    const plain = t.replace(/^(-?)[£$€]/, '$1').replace(/%$/, '')
    const n = plain === '' ? NaN : Number(plain)
    if (Number.isFinite(n)) numbers.push(n)
    else ignored.push(t)
  }
  // "1,000 2,000", "1,200, 1,500" and "1,5 2,5" split on the comma, which is a separator here.
  // A plain "100,200,300" is a list, so without spaces or a leading 1,0 it shows no warning.
  const spaced = /\s/.test(input.trim())
  const commaInNumber = (spaced && (/\d,\d{3}(?!\d)/.test(input) || (!/,\s/.test(input) && /\d,\d/.test(input))))
    || /^\s*\d{1,3},0\d{2}(?!\d)/.test(input)
  return { numbers, ignored, commaInNumber }
}

/** Frequencies must be whole numbers of zero or more, one for each value. */
export function parseFrequencies(input: string, count: number): { freqs: number[] | null; error: string | null } {
  if (input.trim() === '') return { freqs: null, error: null }
  const { numbers, ignored } = parseValues(input)
  if (ignored.length > 0 || numbers.some((f) => f < 0 || !Number.isInteger(f))) return { freqs: null, error: 'Frequencies must be whole numbers.' }
  if (numbers.length !== count) return { freqs: null, error: `You have ${count} values but ${numbers.length} frequencies. Enter one frequency for each value, in the same order.` }
  return { freqs: numbers, error: null }
}

export function calculate(input: string, frequencies = '') {
  const { numbers } = parseValues(input)
  const { freqs, error } = parseFrequencies(frequencies, numbers.length)
  if (error) return null
  const pairs = numbers.map((x, i) => ({ x, f: freqs ? freqs[i] : 1 })).filter((p) => p.f > 0)
  const n = pairs.reduce((a, p) => a + p.f, 0)
  if (n < 2) return null

  const sorted = [...pairs].sort((a, b) => a.x - b.x)
  const valueAt = (position: number) => {
    let seen = 0
    for (const p of sorted) { seen += p.f; if (position <= seen) return p.x }
    return sorted[sorted.length - 1].x
  }
  const sum = pairs.reduce((a, p) => a + p.x * p.f, 0)
  const min = sorted[0].x
  const max = sorted[sorted.length - 1].x
  // Identical values have no spread; without this, 2.3 repeated shows 4.441e-16
  const mean = min === max ? min : sum / n
  const sxx = min === max ? 0 : pairs.reduce((a, p) => a + p.f * Math.pow(p.x - mean, 2), 0)
  const variance = sxx / n
  const sampleVariance = sxx / (n - 1)
  const stdDev = Math.sqrt(variance)
  const median = n % 2 === 0 ? (valueAt(n / 2) + valueAt(n / 2 + 1)) / 2 : valueAt((n + 1) / 2)

  return { n, mean, sxx, variance, sampleVariance, stdDev, sampleStdDev: Math.sqrt(sampleVariance), median, min, max, range: max - min, sum }
}

// Four decimals, except for very small values, which keep four significant figures
export const fmt = (v: number) => {
  if (Number.isInteger(v)) return v.toString()
  return Math.abs(v) < 0.01 ? Number(v.toPrecision(4)).toString() : v.toFixed(4)
}

const areaCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring resize-y'
const warnCls = 'rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4 text-sm'

export default function StdDevCalculator() {
  const [input, setInput] = useState('10, 12, 23, 23, 16, 23, 21, 16')
  const [frequencies, setFrequencies] = useState('')
  const result = useMemo(() => calculate(input, frequencies), [input, frequencies])
  const parsed = useMemo(() => parseValues(input), [input])
  const freqError = useMemo(() => parseFrequencies(frequencies, parsed.numbers.length).error, [frequencies, parsed])

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium mb-2">Enter Numbers (commas, spaces or new lines)</label>
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={3} placeholder="10, 12, 23, 23, 16, 23, 21, 16" className={areaCls} aria-label="Enter Numbers (commas, spaces or new lines)" />
      </div>
      <div>
        <label className="block text-sm font-medium mb-2">Frequencies (optional, for a frequency table)</label>
        <textarea value={frequencies} onChange={(e) => setFrequencies(e.target.value)} rows={1} placeholder="e.g. 3, 5, 2" className={areaCls} aria-label="Frequencies (optional, for a frequency table)" />
        <p className="text-xs text-muted-foreground mt-1">For grouped data, enter the midpoint of each class above. The answer is then an estimate.</p>
      </div>

      {parsed.ignored.length > 0 && (
        <div role="alert" className={warnCls}>
          Ignored because they are not plain numbers: {parsed.ignored.join(', ')}
        </div>
      )}
      {parsed.commaInNumber && (
        <div role="alert" className={warnCls}>
          Commas separate values here, so 1,000 counts as 1 and 0, and 2,5 as 2 and 5. Remove thousands commas and use a point for decimals.
        </div>
      )}
      {freqError && <div role="alert" className={warnCls}>{freqError}</div>}
      {!result && !freqError && (
        <div role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          {parsed.numbers.length === 1
            ? 'One value has no spread to measure. Enter at least two numbers.'
            : 'Enter at least two numbers, separated by commas or spaces.'}
        </div>
      )}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Std Dev (Population, ÷ n)</p><p className="text-lg font-bold text-primary">{fmt(result.stdDev)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Std Dev (Sample, ÷ n−1)</p><p className="text-lg font-bold">{fmt(result.sampleStdDev)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Mean</p><p className="text-lg font-bold">{fmt(result.mean)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Median</p><p className="text-lg font-bold">{fmt(result.median)}</p></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Variance (Population)</p><p className="text-lg font-bold">{fmt(result.variance)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Variance (Sample)</p><p className="text-lg font-bold">{fmt(result.sampleVariance)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Sum of squared deviations (Sxx)</p><p className="text-lg font-bold">{fmt(result.sxx)}</p></div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Count</p><p className="text-lg font-bold">{result.n}</p></div>
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Sum</p><p className="text-lg font-bold">{fmt(result.sum)}</p></div>
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Min</p><p className="text-lg font-bold">{fmt(result.min)}</p></div>
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Max</p><p className="text-lg font-bold">{fmt(result.max)}</p></div>
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Range</p><p className="text-lg font-bold">{fmt(result.range)}</p></div>
          </div>
        </div>
      )}
    </div>
  )
}
