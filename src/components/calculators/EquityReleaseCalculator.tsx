import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import WholeYears from '@/components/WholeYears'

// Lifetime mortgages start at 55
const MIN_AGE = 55
// Largest share of the home's value (%) that two lenders publish for each age from 55, standard health.
// Legal & General Home Finance product summary DA631 (26 August 2026): one person to 83+, a couple to 86+.
// LiveMore product guide (21 August 2026): the highest of its ten bands, to 80+. Re-check when the guides change.
const LG_ONE = [21, 21, 22, 22, 25, 26, 26, 28, 28, 30, 30, 31, 31, 35, 35, 37, 37, 40, 40, 42, 42, 45, 45, 48, 50, 50, 52, 52, 53]
const LG_COUPLE = [18, 19, 19, 19, 20, 20, 21, 21, 22, 22, 25, 26, 26, 28, 28, 30, 30, 31, 35, 35, 37, 37, 40, 42, 42, 45, 45, 48, 50, 50, 52, 53]
const LIVEMORE = [23.5, 24.5, 25.5, 26.75, 27.75, 30.25, 32, 33, 34, 35, 36, 37.75, 38.75, 39.75, 40.75, 41.25, 42.5, 43.5, 45, 46, 47.25, 48.25, 49.25, 50.25, 51.25, 53.5]
const PROJECTION_YEARS = 25
const COMPARE_YEAR = 20

const atAge = (table: number[], age: number) => (age < MIN_AGE ? 0 : table[Math.min(age - MIN_AGE, table.length - 1)])

type Projection = { year: number; owed: number; equity: number; propertyVal: number; capped: boolean }

function calculate(propertyValue: number, age: number, mortgageOutstanding: number, interestRate: number, houseGrowth = 2, requested = 0, couple = false, later = 0, laterYears = 0) {
  const lowLtv = atAge(couple ? LG_COUPLE : LG_ONE, age)
  const highLtv = atAge(LIVEMORE, age)
  const maxLoan = propertyValue * (highLtv / 100)
  // Any existing mortgage has to be cleared from the loan first
  const maxRelease = maxLoan - mortgageOutstanding
  const lowRelease = Math.max(0, propertyValue * (lowLtv / 100) - mortgageOutstanding)
  const base = { lowLtv, highLtv, maxLoan, lowRelease, maxRelease: Math.max(0, maxRelease), release: 0, loan: 0, overMax: false, drawn: 0, laterCut: false, owedAtCompare: 0, lumpAtCompare: 0, lumpCapped: false, projections: [] as Projection[], firstCappedYear: 0 }

  if (age < MIN_AGE) return { ...base, status: 'underAge' as const }
  if (maxRelease <= 0) return { ...base, status: 'mortgageTooLarge' as const }

  const release = requested > 0 ? Math.min(requested, maxRelease) : maxRelease
  const loan = release + mortgageOutstanding

  // Compound interest rolls up with no repayments; the no-negative-equity
  // guarantee means the estate never repays more than the sale value, so
  // remaining equity is floored at £0.
  const all: Projection[] = []
  let owed = loan
  let propVal = propertyValue
  // Drawdown: the extra amount is taken at the end of each of the first years and
  // earns interest from then. All withdrawals together stay within the maximum.
  let drawn = 0
  for (let y = 1; y <= PROJECTION_YEARS; y++) {
    owed *= (1 + interestRate / 100)
    propVal *= (1 + houseGrowth / 100)
    if (y <= laterYears) {
      const draw = Math.max(0, Math.min(later, maxRelease - release - drawn))
      owed += draw
      drawn += draw
    }
    all.push({ year: y, owed, equity: Math.max(0, propVal - owed), propertyVal: propVal, capped: owed > propVal })
  }
  const firstCappedYear = all.find((p) => p.capped)?.year || 0

  return {
    ...base,
    status: 'ok' as const,
    release,
    loan,
    overMax: requested > maxRelease,
    drawn,
    laterCut: later * laterYears > drawn + 0.005,
    // The no-negative-equity guarantee: never more to repay than the home is worth
    owedAtCompare: Math.min(all[COMPARE_YEAR - 1].owed, all[COMPARE_YEAR - 1].propertyVal),
    lumpAtCompare: Math.min((loan + drawn) * Math.pow(1 + interestRate / 100, COMPARE_YEAR), all[COMPARE_YEAR - 1].propertyVal),
    lumpCapped: (loan + drawn) * Math.pow(1 + interestRate / 100, COMPARE_YEAR) > all[COMPARE_YEAR - 1].propertyVal,
    projections: all.filter((p) => p.year === 1 || p.year % 5 === 0),
    firstCappedYear,
  }
}

export default function EquityReleaseCalculator() {
  const [value, setValue] = useState('350000')
  const [age, setAge] = useState('68')
  const [mortgage, setMortgage] = useState('0')
  const [amount, setAmount] = useState('80000')
  // Which? put the average lifetime mortgage rate at around 7% in December 2026
  const [rate, setRate] = useState('7')
  const [growth, setGrowth] = useState('2')
  const [couple, setCouple] = useState(false)
  const [later, setLater] = useState('')
  const [laterFor, setLaterFor] = useState('10')

  const v = parseFloat(value.replace(/[£,\s]/g, '')) || 0
  const a = parseInt(age) || 0
  const m = Math.max(0, parseFloat(mortgage.replace(/[£,\s]/g, '')) || 0)
  const req = parseFloat(amount.replace(/[£,\s]/g, '')) || 0
  const r = parseFloat(rate) || 0
  const g = parseFloat(growth) || 0
  const noRate = rate.trim() === '' // blank is not 0%: the debt would never grow
  const lt = Math.max(0, parseFloat(later.replace(/[£,\s]/g, '')) || 0)
  const ly = Math.min(COMPARE_YEAR, Math.max(0, parseInt(laterFor) || 0))
  const result = useMemo(() => calculate(v, a, m, r, g, req, couple, lt, ly), [v, a, m, r, g, req, couple, lt, ly])
  // Whole pounds in the table: with pence the columns run into each other on a phone
  const pounds = (n: number) => formatCurrency(Math.round(n))
  const whole = (n: number) => formatCurrency(Math.floor(n + 1e-6))

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium mb-2">Who is borrowing?</p>
        <div className="grid grid-cols-2 gap-2">
          {[{ v: false, l: 'One person' }, { v: true, l: 'A couple' }].map((o) => (
            <button aria-pressed={couple === o.v} key={o.l} onClick={() => setCouple(o.v)} className={`px-3 py-2.5 rounded-xl text-sm font-medium transition-colors border ${couple === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l}</button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Property Value</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Property Value" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Your Age</label><input type="number" min="55" max="90" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Age" /><p className="text-xs text-muted-foreground mt-1">For a couple, the younger one&apos;s age.</p></div>
        <div><label className="block text-sm font-medium mb-2">Outstanding Mortgage</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={mortgage} onChange={(e) => setMortgage(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Outstanding Mortgage" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Amount to Release</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Maximum" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Amount to Release" /></div><p className="text-xs text-muted-foreground mt-1">Leave blank for the maximum.</p></div>
        <div><label className="block text-sm font-medium mb-2">Interest rate (AER, %)</label><input type="number" min="3" max="10" step="0.05" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Interest rate (AER, %)" /><p className="text-xs text-muted-foreground mt-1">Use the AER, not the monthly rate (MER). The average was around 7% in December 2026 (Which?).</p></div>
        <div><label className="block text-sm font-medium mb-2">House Price Growth (%/yr)</label><input type="number" min="-5" max="10" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="House Price Growth (%/yr)" /></div>
        <div><label className="block text-sm font-medium mb-2">Drawdown: Extra Each Year</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={later} onChange={(e) => setLater(e.target.value)} placeholder="0" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Drawdown: Extra Each Year" /></div><p className="text-xs text-muted-foreground mt-1">Optional. Taken on top of the first amount.</p></div>
        {lt > 0 && <div><label className="block text-sm font-medium mb-2">For How Many Years (up to 20)</label><input type="number" min="1" max="20" step="1" value={laterFor} onChange={(e) => setLaterFor(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="For How Many Years (up to 20)" /><WholeYears value={laterFor} used={ly} /></div>}
      </div>

      {v > 0 && m < v && (
        <p className="text-sm text-muted-foreground">Your equity today: <span className="font-medium text-foreground">{formatCurrency(v - m)}</span>, or {Math.round((v - m) / v * 1000) / 10}% of the home&apos;s value ({formatCurrency(v)} less a mortgage of {formatCurrency(m)}). To borrow against it with monthly repayments instead, see the <a href="/calculator/remortgage-calculator/" className="text-primary underline">remortgage calculator</a>.</p>
      )}

      {v > 0 && result.status === 'underAge' && (
        <div className="rounded-2xl bg-muted/50 p-6 text-center animate-fade-in-up">
          <p className="text-lg font-bold">Lifetime mortgages are available from age 55</p>
          <p className="text-sm text-muted-foreground mt-1">Home reversion plans usually start at 65. Enter an age of 55 or over to see an estimate.</p>
        </div>
      )}

      {v > 0 && result.status === 'mortgageTooLarge' && (
        <div className="rounded-2xl bg-destructive/10 p-6 text-center animate-fade-in-up">
          <p className="text-lg font-bold text-destructive">Mortgage too large to clear</p>
          <p className="text-sm text-muted-foreground mt-1">At age {a} the indicative maximum lifetime mortgage is {formatCurrency(result.maxLoan)} ({result.highLtv}% of the property value), which would not repay your {formatCurrency(m)} mortgage. A lifetime mortgage has to clear any existing mortgage first, so you would need to reduce the balance, wait until you are older or look at a retirement interest-only mortgage or downsizing.</p>
        </div>
      )}

      {v > 0 && result.status === 'ok' && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Indicative Maximum Tax-Free Release</p>
            <p className="text-2xl font-bold text-primary mt-1">{result.lowRelease > 0 ? `${whole(result.lowRelease)} to` : 'Up to'} {whole(result.maxRelease)}</p>
            {result.lowRelease <= 0 && <p className="text-sm mt-1">Not every lender would agree: at {result.lowLtv}% the loan would be {whole(v * result.lowLtv / 100)}, which does not clear your mortgage.</p>}
            <p className="text-sm text-muted-foreground mt-1">{result.lowLtv}% to {result.highLtv}% of the property value at age {a}{couple ? ' for a couple' : ''}{m > 0 ? `, after clearing your ${formatCurrency(m)} mortgage` : ''}</p>
            {!noRate && <p className="text-sm mt-2">Projection below: releasing <span className="font-medium">{formatCurrency(result.release)}</span>{result.overMax || req <= 0 ? ' (the top of the range)' : ''}{result.drawn > 0 ? ` now and ${formatCurrency(result.drawn)} in later withdrawals` : ''}{m > 0 ? `, a first loan of ${formatCurrency(result.loan)} with your mortgage` : ''}</p>}
          </div>
          {lt > 0 && result.laterCut && <p className="text-sm">Your withdrawals would pass the top of the range, so only {formatCurrency(result.drawn)} of the later amounts is counted.</p>}
          {!noRate && result.drawn > 0 && <p className="rounded-xl bg-muted/50 p-4 text-sm">After {COMPARE_YEAR} years there would be {pounds(result.owedAtCompare)} to repay. Taking the whole {formatCurrency(result.release + result.drawn)} at the start would leave {pounds(result.lumpAtCompare)} to repay, {Math.round(result.lumpAtCompare) > Math.round(result.owedAtCompare) ? `${pounds(Math.round(result.lumpAtCompare) - Math.round(result.owedAtCompare))} more` : 'the same'}.{result.lumpCapped ? ' That is the value of the home by then, the most that ever has to be repaid.' : ''} This uses one rate throughout; lenders charge each withdrawal the rate on offer on the day.</p>}
          {noRate && <p className="text-sm text-muted-foreground" role="status">Enter the interest rate to see how the debt grows and what would be left.</p>}
          {!noRate && result.projections.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Year</th><th className="text-right py-2 font-medium text-muted-foreground">Amount Owed</th><th className="text-right py-2 font-medium text-muted-foreground">Property Value</th><th className="text-right py-2 font-medium text-muted-foreground">Remaining Equity</th></tr></thead>
                <tbody>{result.projections.map(p => (
                  <tr key={p.year} className="border-b border-border/50"><td className="py-2">{p.year}</td><td className="text-right tabular-nums text-destructive">{pounds(p.owed)}{p.capped ? '*' : ''}</td><td className="text-right tabular-nums">{pounds(p.propertyVal)}</td><td className={`text-right tabular-nums font-medium ${p.equity > 0 ? 'text-green-600' : 'text-destructive'}`}>{pounds(p.equity)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            {!noRate && result.firstCappedYear > 0 && <p>* From year {result.firstCappedYear} the debt would exceed the home&apos;s value. Under the no-negative-equity guarantee the estate never repays more than the sale value, so remaining equity is shown as £0.</p>}
            <p>Equity release is a lifetime mortgage. Interest rolls up, so the amount owed grows over time. The range runs between the largest shares two lenders published for each age in August 2026: Legal &amp; General and LiveMore. These are the most they allow, and you may be offered less. Other lenders differ, some lend more to people in poor health, and some homes are not accepted. Always seek independent financial advice. Assumes {g}% annual house price growth.</p>
            <p>{couple ? 'Only the lower figure comes from a table for couples (Legal & General). LiveMore\'s table does not say how it treats two borrowers, so do not count on the top of the range.' : 'LiveMore was reported to have raised its limits for one person by 1 percentage point in November 2026, which is not included here.'}</p>
            {a > 90 && <p>Both lenders take new customers only up to age 90. Some others have no upper limit, so ask an adviser.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
