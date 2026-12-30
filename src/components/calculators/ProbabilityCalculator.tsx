import { useState } from 'react'
import { atLeastOnce, fmtOneIn, fmtPercent, howRare, inARow, parseChance, type ChanceMode } from '@/data/chance'

type Relation = 'independent' | 'exclusive'

// Exact integer arithmetic, so large n doesn't overflow or lose precision
function permutation(n: number, r: number): bigint { let p = 1n; for (let i = 0; i < r; i++) p *= BigInt(n - i); return p }
function combination(n: number, r: number): bigint {
  const k = Math.min(r, n - r)
  let c = 1n
  for (let i = 1; i <= k; i++) c = (c * BigInt(n - k + i)) / BigInt(i)
  return c
}
const MAX_N = 1000

// Up to 15 digits in full, beyond that in scientific notation
function fmtBig(v: bigint | null) {
  if (v === null) return '—'
  const digits = v.toString()
  if (digits.length <= 15) return v.toLocaleString('en-GB')
  return `${digits[0]}.${digits.slice(1, 4)} × 10^${digits.length - 1}`
}

function eventProbabilities(a: number, b: number, relation: Relation) {

  // 1 + 0.4 - 0.4 and 0.077 + 0.923 come out a hair under 1 in floating point, and fmtProb would call that "over 0.9999"
  const sure = (n: number) => (Math.abs(n - 1) < 1e-12 ? 1 : n)
  // Mutually exclusive events cannot share more than the whole of the probability
  const possible = relation === 'independent' || a + b <= 1 + 1e-12
  const pAandB = relation === 'independent' ? a * b : 0
  return {
    possible,
    pAorB: sure(relation === 'independent' ? a + b - a * b : a + b),
    pAandB,
    pNotA: 1 - a,
    // P(A|B) is undefined when B cannot happen
    pAgivenB: b > 0 ? pAandB / b : null,
  }
}

// Four decimals would show a small probability as 0.0000, so use powers of ten below that
function fmtProb(n: number | null) {
  if (n === null || isNaN(n) || !isFinite(n)) return '—'
  if (n > 0 && n < 0.0001) {
    const [mantissa, exponent] = n.toExponential(2).split('e')
    return `${mantissa} × 10^${Number(exponent)}`
  }
  if (n < 1 && n > 0.9999) return 'over 0.9999'
  return n < 1 && n > 0 ? n.toFixed(4) : n.toLocaleString('en-GB')
}

// "0.3", "30%", "3/10" or 0. Null when the box is empty or holds no possible probability
function parseEvent(text: string): number | null {
  return /^\s*(0+\.?0*|\.0+)\s*%?\s*$/.test(text) ? 0 : parseChance(text, 'decimal')
}

// Whole numbers only: Number() rejects 10.7 as an integer, where parseInt would quietly use 10
function countingResults(n: number, r: number) {
  const valid = Number.isInteger(n) && Number.isInteger(r) && n >= 0 && r >= 0 && r <= n && n <= MAX_N
  return { valid, comb: valid ? combination(n, r) : null, perm: valid ? permutation(n, r) : null }
}

// The same chance rewritten for the input box when the reader switches between the three forms
function chanceText(p: number, mode: ChanceMode) {
  const n = mode === 'oneIn' ? 1 / p : mode === 'percent' ? p * 100 : p
  return n.toLocaleString('en-GB', { maximumSignificantDigits: 6, useGrouping: mode === 'oneIn' })
}
const CHANCE_LABEL: Record<ChanceMode, string> = { oneIn: 'Chance: 1 in', percent: 'Chance (%)', decimal: 'Chance (0 to 1)' }
const CHANCE_ERROR: Record<ChanceMode, string> = {
  oneIn: 'Enter a number of 1 or more, such as 500 for a 1 in 500 chance.',
  percent: 'Enter a percentage above 0 and up to 100.',
  decimal: 'Enter a probability above 0 and up to 1, such as 0.05 for 5%.',
}

export default function ProbabilityCalculator() {
  const [mode, setMode] = useState<ChanceMode>('oneIn')
  const [chance, setChance] = useState('13,000')
  const [tries, setTries] = useState('100')
  const [eventA, setEventA] = useState('0.3')
  const [eventB, setEventB] = useState('0.5')
  const [relation, setRelation] = useState<Relation>('independent')
  const [combN, setCombN] = useState('10')
  const [combR, setCombR] = useState('3')

  const p = parseChance(chance, mode)
  const triesN = Number(tries.replace(/[,\s]/g, ''))
  const triesOk = Number.isInteger(triesN) && triesN >= 1
  const once = p !== null && triesOk ? (p === 1 ? 1 : atLeastOnce(p, triesN)) : null
  const triesText = triesOk ? triesN.toLocaleString('en-GB') : 'N'

  const readA = parseEvent(eventA)
  const readB = parseEvent(eventB)
  const bothRead = readA !== null && readB !== null
  const a = readA ?? 0
  const b = readB ?? 0

  const { possible, pAorB, pAandB, pNotA, pAgivenB } = eventProbabilities(a, b, relation)
  const validP = bothRead && possible

  const { valid: validNR, comb, perm } = countingResults(combN.trim() === '' ? NaN : Number(combN), combR.trim() === '' ? NaN : Number(combR))

  const fmt = (n: number | null) => (validP ? fmtProb(n) : '—')

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">1 in N Chance to Percentage</h3>
        <div className="grid grid-cols-3 gap-2">
          {([{ v: 'oneIn' as ChanceMode, l: '1 in N' }, { v: 'percent' as ChanceMode, l: 'Percent' }, { v: 'decimal' as ChanceMode, l: 'Decimal' }]).map((o) => (
            <button key={o.v} aria-pressed={mode === o.v} onClick={() => { if (o.v === mode) return; setMode(o.v); if (p !== null) setChance(chanceText(p, o.v)) }} className={`px-2 py-2.5 rounded-xl text-sm font-medium transition-colors border ${mode === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4 items-end">
          <div><label htmlFor="chance-value" className="block text-sm font-medium mb-2">{CHANCE_LABEL[mode]}</label><input id="chance-value" type="text" inputMode="decimal" value={chance} onChange={(e) => setChance(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          <div><label htmlFor="chance-tries" className="block text-sm font-medium mb-2">Number of tries</label><input id="chance-tries" type="text" inputMode="numeric" value={tries} onChange={(e) => setTries(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-primary/10 px-2 py-4 text-center"><p className="text-xs text-muted-foreground">As a percentage</p><p className="text-lg sm:text-xl font-bold text-primary break-words">{p === null ? '—' : fmtPercent(p)}</p></div>
          <div className="rounded-xl bg-primary/10 px-2 py-4 text-center"><p className="text-xs text-muted-foreground">As 1 in N</p><p className="text-lg sm:text-xl font-bold text-primary break-words">{p === null ? '—' : fmtOneIn(p)}</p></div>
          <div className="rounded-xl bg-muted/50 px-2 py-4 text-center"><p className="text-xs text-muted-foreground">At least once in {triesText} {triesN === 1 ? 'try' : 'tries'}</p><p className="text-lg sm:text-xl font-bold break-words">{once === null ? '—' : once > 0.9999 && p !== 1 ? 'over 99.99%' : fmtPercent(once)}</p></div>
          <div className="rounded-xl bg-muted/50 px-2 py-4 text-center"><p className="text-xs text-muted-foreground">Every time, {triesText} in a row</p><p className="text-lg sm:text-xl font-bold break-words">{p === null || !triesOk ? '—' : inARow(p, triesN)}</p></div>
        </div>
        {p !== null && howRare(p) && <p className="text-sm">{howRare(p)}</p>}
        {p === null && <p role="alert" className="text-sm text-destructive">{CHANCE_ERROR[mode]}</p>}
        {!triesOk && <p role="alert" className="text-sm text-destructive">Enter the number of tries as a whole number of 1 or more.</p>}
        <p className="text-xs text-muted-foreground">Assumes each try is independent with the same chance. You can also type 1 in 13,000, 13k or 1:13,000, which is read as 1 in 13,000.</p>
      </div>

      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Event Probability</h3>
        <div className="grid grid-cols-2 gap-2">
          {([{ v: 'independent' as Relation, l: 'Independent' }, { v: 'exclusive' as Relation, l: 'Mutually Exclusive' }]).map((o) => (
            <button aria-pressed={relation === o.v} key={o.v} onClick={() => setRelation(o.v)} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${relation === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium mb-2">P(A)</label><input type="text" value={eventA} onChange={(e) => setEventA(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="P(A)" /></div>
          <div><label className="block text-sm font-medium mb-2">P(B)</label><input type="text" value={eventB} onChange={(e) => setEventB(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="P(B)" /></div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-center"><p className="text-xs text-muted-foreground">P(A or B)</p><p className="text-lg font-bold text-primary">{fmt(pAorB)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">P(A and B)</p><p className="text-lg font-bold">{fmt(pAandB)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">P(not A)</p><p className="text-lg font-bold">{fmt(pNotA)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">P(A|B)</p><p className="text-lg font-bold">{fmt(pAgivenB)}</p></div>
        </div>
        {!bothRead && <p role="status" className="text-sm text-destructive">Enter both probabilities, from 0 to 1. You can also type 50% or 1/2.</p>}
        {bothRead && !possible && <p className="text-sm text-destructive">Mutually exclusive events cannot add up to more than 1.</p>}
        {validP && pAgivenB === null && <p className="text-sm text-muted-foreground">P(A|B) is undefined when P(B) is 0, because B never happens.</p>}
        <p className="text-xs text-muted-foreground">{relation === 'independent'
          ? 'Assumes independent events. P(A or B) = P(A) + P(B) - P(A)P(B), and P(A|B) is simply P(A).'
          : 'Assumes mutually exclusive events. P(A or B) = P(A) + P(B), and P(A and B) and P(A|B) are 0.'} Dependent events need their own P(B|A), which this tool does not take.</p>
      </div>

      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Combinations & Permutations</h3>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium mb-2">n (total items)</label><input type="number" min="0" max={MAX_N} value={combN} onChange={(e) => setCombN(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="n (total items)" /></div>
          <div><label className="block text-sm font-medium mb-2">r (choosing)</label><input type="number" min="0" max={MAX_N} value={combR} onChange={(e) => setCombR(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="r (choosing)" /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">C(n,r) Combinations</p><p className="text-xl font-bold text-primary">{fmtBig(comb)}</p><p className="text-xs text-muted-foreground">Order doesn't matter</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">P(n,r) Permutations</p><p className="text-xl font-bold">{fmtBig(perm)}</p><p className="text-xs text-muted-foreground">Order matters</p></div>
        </div>
        {!validNR && <p className="text-sm text-destructive">Enter whole numbers with r no bigger than n, and n up to {MAX_N.toLocaleString('en-GB')}.</p>}
      </div>
    </div>
  )
}
