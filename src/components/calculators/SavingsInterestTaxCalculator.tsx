import { useState, useMemo } from 'react'
import { formatCurrency, ukPersonalAllowance, ukIncomeTax, UK_BASIC_BAND, UK_ADDITIONAL_THRESHOLD } from '@/utils'

// Personal Savings Allowance 2026/27
const PSA_BASIC = 1_000
const PSA_HIGHER = 500
const PSA_ADDITIONAL = 0
// Starting rate for savings: up to £5,000 at 0%, reduced £1 for £1 by
// non-savings taxable income (gov.uk/apply-tax-free-interest-on-savings)
const STARTING_RATE_BAND = 5_000
// Savings income rates 2026/27. From 6 April 2027: 22%, 42% and 47% are already law (Finance Act 2026, s.5);
// Budget 2026 plans 24/44/49% instead (Finance Bill 2026-27, not yet law)
const BASIC_RATE = 0.20
const HIGHER_RATE = 0.40
const ADDITIONAL_RATE = 0.45
// Dividends are taxed on top of interest: £500 at 0%, then these rates
const DIVIDEND_ALLOWANCE = 500
const DIVIDEND_RATES = [0.1075, 0.3575, 0.3935]

type Band = 'basic' | 'higher' | 'additional'

// Portion of the slice [from, to] of taxable income that falls inside [lo, hi]
function overlap(from: number, to: number, lo: number, hi: number) {
  return Math.max(0, Math.min(to, hi) - Math.max(from, lo))
}

// Tax on savings interest, with salary treated as non-savings income and any
// dividends stacked on top of the interest.
// HMRC order: non-savings income uses the Personal Allowance first, unused
// allowance covers interest, then the starting rate for savings, then the
// Personal Savings Allowance (0% but it still uses up band), and whatever is
// left is taxed as the top slice at 20% / 40% / 45%.
// `moved` is Personal Allowance set against the interest instead of the salary.
function taxOnInterest(interest: number, salary: number, dividends = 0, moved = 0) {
  const pa = ukPersonalAllowance(salary + interest + dividends)
  const nonSavingsTaxable = Math.max(0, salary - pa + moved)
  const totalTaxable = Math.max(0, salary + interest + dividends - pa)

  // PSA depends on the band of total taxable income, interest and dividends included
  const band: Band = totalTaxable > UK_ADDITIONAL_THRESHOLD ? 'additional' : totalTaxable > UK_BASIC_BAND ? 'higher' : 'basic'
  const psa = band === 'basic' ? PSA_BASIC : band === 'higher' ? PSA_HIGHER : PSA_ADDITIONAL

  const startingBand = Math.max(0, STARTING_RATE_BAND - nonSavingsTaxable)
  // Unused Personal Allowance goes where it saves most: first to interest above
  // the 0% bands, then to dividends above their allowance, then to what is left
  const spare = Math.max(0, pa - moved - salary) + moved
  const needed = Math.min(spare, Math.max(0, interest - startingBand - psa))
  const toDividends = Math.min(spare - needed, Math.max(0, dividends - DIVIDEND_ALLOWANCE))
  const coveredByPa = Math.min(interest, spare - toDividends)
  let remaining = interest - coveredByPa
  let position = nonSavingsTaxable

  const coveredByStarting = Math.min(remaining, startingBand)
  remaining -= coveredByStarting
  position += coveredByStarting

  const coveredByPsa = Math.min(remaining, psa)
  remaining -= coveredByPsa
  position += coveredByPsa

  const end = position + remaining
  const atBasic = overlap(position, end, 0, UK_BASIC_BAND)
  const atHigher = overlap(position, end, UK_BASIC_BAND, UK_ADDITIONAL_THRESHOLD)
  const atAdditional = overlap(position, end, UK_ADDITIONAL_THRESHOLD, Infinity)
  const tax = atBasic * BASIC_RATE + atHigher * HIGHER_RATE + atAdditional * ADDITIONAL_RATE

  const dividendEnd = end + dividends - Math.min(dividends, spare - coveredByPa)
  const dividendStart = Math.min(dividendEnd, end + DIVIDEND_ALLOWANCE)
  const dividendTax = overlap(dividendStart, dividendEnd, 0, UK_BASIC_BAND) * DIVIDEND_RATES[0]
    + overlap(dividendStart, dividendEnd, UK_BASIC_BAND, UK_ADDITIONAL_THRESHOLD) * DIVIDEND_RATES[1]
    + overlap(dividendStart, dividendEnd, UK_ADDITIONAL_THRESHOLD, Infinity) * DIVIDEND_RATES[2]

  return { pa, band, psa, coveredByPa, startingBand, coveredByStarting, coveredByPsa, atBasic, atHigher, atAdditional, tax, dividendTax }
}

// Interest also counts towards the £100,000 Personal Allowance taper, which
// raises the tax on the salary itself, and it pushes dividends further up the
// bands. This is the extra tax on the salary and dividends that it causes.
function knockOnFor(salary: number, dividends: number, t: { pa: number; dividendTax: number }) {
  const without = taxOnInterest(0, salary, dividends)
  return Math.max(0, ukIncomeTax(salary, t.pa) + t.dividendTax - ukIncomeTax(salary, without.pa) - without.dividendTax)
}

// All the extra tax the interest causes: tax on the interest slice plus the
// knock-on tax on the salary and dividends.
function extraTax(interest: number, salary: number, dividends: number) {
  const t = taxOnInterest(interest, salary, dividends)
  return t.tax + knockOnFor(salary, dividends, t)
}

// The allowance goes where it cuts the tax most (Income Tax Act 2007, s.25(2)). When interest crosses into a higher
// band, moving part of it from the salary to the interest can put the savings allowance in the dearer band.
// Lowest tax on the whole income; the best split is at a band edge or in the grid.
function lowestTax(interest: number, salary: number, dividends: number) {
  const { pa, psa } = taxOnInterest(interest, salary, dividends)
  const most = Math.min(pa, salary, interest + dividends)
  const taxable = Math.max(0, salary - pa)
  const edges = [UK_BASIC_BAND, UK_ADDITIONAL_THRESHOLD].flatMap((edge) => [edge - taxable, edge - taxable - psa, edge - taxable + psa])
  const splits = [0, ...edges, ...Array.from({ length: 101 }, (_, i) => (most * i) / 100)].filter((x) => x >= 0 && x <= most)
  return Math.min(...splits.map((moved) => {
    const t = taxOnInterest(interest, salary, dividends, moved)
    return ukIncomeTax(salary, t.pa - moved) + t.tax + t.dividendTax
  }))
}

// Largest amount of interest that adds no tax at all for this salary. Extra
// tax never falls as interest rises, so a bisection finds the edge.
function maxTaxFreeInterest(salary: number, dividends: number) {
  if (extraTax(1_000_000, salary, dividends) === 0) return 1_000_000
  let lo = 0
  let hi = 1_000_000
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (extraTax(mid, salary, dividends) > 1e-6) hi = mid
    else lo = mid
  }
  return Math.round(lo * 100) / 100
}

function calculate(savingsBalance: number, interestRate: number, salary: number, dividends: number) {
  const annualInterest = savingsBalance * (interestRate / 100)
  const t = taxOnInterest(annualInterest, salary, dividends)
  const taxFree = t.coveredByPa + t.coveredByStarting + t.coveredByPsa
  // The interest can also take total income over £100,000 and cost Personal
  // Allowance, or push dividends into a higher band. That cost is part of what
  // the interest really costs you, so it is added to the tax figure.
  const taperCost = knockOnFor(salary, dividends, t)
  const totalTax = t.tax + taperCost
  const splitSaving = totalTax - (lowestTax(annualInterest, salary, dividends) - lowestTax(0, salary, dividends))
  const netInterest = annualInterest - totalTax
  const effectiveRate = savingsBalance > 0 ? (netInterest / savingsBalance) * 100 : 0

  const maxInterest = maxTaxFreeInterest(salary, dividends)
  const maxTaxFree = interestRate > 0 ? maxInterest / (interestRate / 100) : 0

  return { annualInterest, ...t, splitSaving, taxFree, totalTax, netInterest, effectiveRate, maxInterest, maxTaxFree, taperCost }
}

export default function SavingsInterestTaxCalculator() {
  const [balance, setBalance] = useState('70000')
  const [rate, setRate] = useState('4')
  const [salary, setSalary] = useState('55000')
  const [dividends, setDividends] = useState('')

  const b = parseFloat(balance.replace(/[£,\s]/g, '')) || 0
  const r = parseFloat(rate) || 0
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const d = Math.max(0, parseFloat(dividends.replace(/[£,\s]/g, '')) || 0)
  const missing = rate.trim() === '' || salary.trim() === '' // a blank salary is not £0: that would show no tax
  const result = useMemo(() => calculate(b, r, s, d), [b, r, s, d])
  const bandLabel = result.band === 'basic' ? 'basic-rate' : result.band === 'higher' ? 'higher-rate' : 'additional-rate'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Savings Balance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={balance} onChange={(e) => setBalance(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Savings Balance" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Interest Rate (%)</label><input type="number" min="0" max="10" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Interest Rate (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Annual Salary (or other non-savings income)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div><p className="text-xs text-muted-foreground mt-1">Not dividends. If you pay higher-rate tax, first take off your gross personal pension contributions and Gift Aid.</p></div>
        <div><label className="block text-sm font-medium mb-2">Dividends Outside an ISA (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" placeholder="0" value={dividends} onChange={(e) => setDividends(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Dividends Outside an ISA (optional)" /></div></div>
      </div>

      {b > 0 && missing && <p className="text-sm text-muted-foreground" role="status">Enter the interest rate and your salary to see the tax. If you have no salary or other income, enter 0.</p>}
      {b > 0 && !missing && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Annual Interest</p><p className="text-lg font-bold">{formatCurrency(result.annualInterest)}</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Tax-Free Interest</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.taxFree)}</p></div>
            <div className={`rounded-xl p-4 text-center ${result.totalTax > 0 ? 'bg-destructive/10' : 'bg-muted/50'}`}><p className="text-xs text-muted-foreground">Tax on Interest</p><p className={`text-lg font-bold ${result.totalTax > 0 ? 'text-destructive' : ''}`}>{result.totalTax > 0 ? formatCurrency(result.totalTax) : 'None'}</p>{result.taperCost > 0 && <p className="text-xs text-muted-foreground mt-1">incl. {formatCurrency(result.taperCost)} {d > 0 ? 'more on your salary and dividends' : 'from lost Personal Allowance'}</p>}</div>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Net Interest</p><p className="text-lg font-bold text-primary">{formatCurrency(result.netInterest)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">How your interest is taxed</p>
            {result.coveredByPa > 0 && <p>Covered by unused Personal Allowance: <span className="font-medium text-foreground">{formatCurrency(result.coveredByPa)}</span></p>}
            {result.coveredByStarting > 0 && <p>Starting rate for savings at 0% (band {formatCurrency(result.startingBand)}): <span className="font-medium text-foreground">{formatCurrency(result.coveredByStarting)}</span></p>}
            <p>Personal Savings Allowance at 0% ({formatCurrency(result.psa)} as a {bandLabel} taxpayer): <span className="font-medium text-foreground">{formatCurrency(result.coveredByPsa)}</span></p>
            {result.atBasic > 0 && <p>Taxed at 20%: {formatCurrency(result.atBasic)} = <span className="font-medium text-foreground">{formatCurrency(result.atBasic * BASIC_RATE)}</span></p>}
            {result.atHigher > 0 && <p>Taxed at 40%: {formatCurrency(result.atHigher)} = <span className="font-medium text-foreground">{formatCurrency(result.atHigher * HIGHER_RATE)}</span></p>}
            {result.atAdditional > 0 && <p>Taxed at 45%: {formatCurrency(result.atAdditional)} = <span className="font-medium text-foreground">{formatCurrency(result.atAdditional * ADDITIONAL_RATE)}</span></p>}
            {result.taperCost > 0 && d > 0 && <p>Knock-on tax: the interest also uses up allowances or basic-rate band, which adds <span className="font-medium text-foreground">{formatCurrency(result.taperCost)}</span> of tax on your salary and dividends. This is included in the tax and net interest above.</p>}
            {result.taperCost > 0 && d === 0 && <p>Lost Personal Allowance: your interest takes total income over £100,000, which reduces your Personal Allowance and adds <span className="font-medium text-foreground">{formatCurrency(result.taperCost)}</span> of tax on your salary. This is included in the tax and net interest above.</p>}
            {result.splitSaving >= 1 && <p>Part of your Personal Allowance can be set against the interest instead of your {d > 0 ? 'other income' : 'salary'} when that costs less. Here it would cut the tax by <span className="font-medium text-foreground">{formatCurrency(result.splitSaving)}</span>, to {formatCurrency(result.totalTax - result.splitSaving)}. If HMRC asks for more, ask them to check how the allowance was used.</p>}
            <p className="pt-1">{d > 0 ? 'Interest you can earn before it adds any tax, on your dividends and salary too' : 'Interest you can earn tax-free on this salary'}: <span className="font-medium text-foreground">{formatCurrency(result.maxInterest)}</span>{r > 0 && <> (a balance of about <span className="font-medium text-foreground">{formatCurrency(result.maxTaxFree)}</span> at {r}%)</>}</p>
            {result.totalTax > 0 && <p>HMRC usually collects this through your tax code or a Simple Assessment; you need Self Assessment only if your interest {d > 0 ? 'or your dividends are' : 'is'} over £10,000 or you already file a return. If no letter has come by the end of November after the tax year, you must contact HMRC.</p>}
            {result.dividendTax > 0 && <p>The tax on the dividends themselves is not included here. If you do not already file a tax return, you must tell HMRC about them by 5 October after the tax year{d > 10_000 ? ', by registering for Self Assessment' : ''}.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
