import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent, ukPersonalAllowance } from '@/utils'
import { BASIC_RATE_BAND, HIGHER_RATE_LIMIT, SALARY_RATES, PROPERTY_RATES_FROM_2027 } from '@/data/budget-2026'
import { scottishSliceTax } from '@/data/scottish-income-tax'

type Region = 'ruk' | 'scotland'
type Year = '2026/27' | '2027/28'

/**
 * Section 24 credit rate. It follows the UK property basic rate for every landlord, Scottish taxpayers
 * included (ITTOIA 2005 s274AA(5), amended by FA 2026 Sch 1 para 40): 20% in 2026/27 and a planned 24% in
 * 2027/28 (Finance Bill 2026-27, not yet law).
 */
const CREDIT_RATE: Record<Year, number> = { '2026/27': 0.2, '2027/28': PROPERTY_RATES_FROM_2027.basic }

/** Tax on a slice of taxable income in England, Wales and NI. The bands are the same in both years. */
function ukSliceTax(from: number, to: number, rates: { basic: number; higher: number; additional: number }): number {
  const slice = (lo: number, hi: number) => Math.max(0, Math.min(to, hi) - Math.max(from, lo))
  return slice(0, BASIC_RATE_BAND) * rates.basic + slice(BASIC_RATE_BAND, HIGHER_RATE_LIMIT) * rates.higher + slice(HIGHER_RATE_LIMIT, Infinity) * rates.additional
}

/**
 * Income tax on other income plus rental profit. The profit is the top slice: the Personal Allowance goes to
 * the other income first, as FA 2026 requires from 2027/28 (in 2026/27 the order makes no difference, because
 * both are taxed at the same rates).
 */
function incomeTax(otherIncome: number, profit: number, region: Region, year: Year): number {
  const total = otherIncome + profit
  const allowance = ukPersonalAllowance(total)
  const otherTaxable = Math.max(0, otherIncome - allowance)
  const taxable = Math.max(0, total - allowance)
  if (region === 'scotland') {
    return scottishSliceTax(0, otherTaxable, year) + scottishSliceTax(otherTaxable, taxable, year, 'propertyRate')
  }
  return ukSliceTax(0, otherTaxable, SALARY_RATES) + ukSliceTax(otherTaxable, taxable, year === '2026/27' ? SALARY_RATES : PROPERTY_RATES_FROM_2027)
}

function calculate(rentalIncome: number, mortgageInterest: number, expenses: number, otherIncome: number, region: Region = 'ruk', year: Year = '2026/27', broughtForward = 0) {
  const profit = rentalIncome - expenses
  const taxableProfit = Math.max(0, profit)
  // A property loss is not set against other income: it is carried forward against future rental profits
  const lossCarriedForward = Math.max(0, -profit)
  const totalIncome = otherIncome + taxableProfit

  // The tax the rent adds is the bill on everything less the bill on the other
  // income alone. Each figure uses its own Personal Allowance, so the taper
  // above £100k that the rent causes is charged to the rent.
  const totalTax = incomeTax(otherIncome, taxableProfit, region, year)
  const taxOnRental = totalTax - incomeTax(otherIncome, 0, region, year)

  // Section 24: a credit on the LOWEST of finance costs, property profits and
  // adjusted total income above the Personal Allowance. Finance costs above
  // that limit are carried forward to the next year, and unused costs from earlier
  // years join this year's (ITTOIA 2005 s274AA).
  const incomeAbovePA = Math.max(0, totalIncome - ukPersonalAllowance(totalIncome))
  const financeCosts = Math.max(0, mortgageInterest) + broughtForward
  const relievedInterest = Math.min(financeCosts, taxableProfit, incomeAbovePA)
  const carriedForward = Math.max(0, financeCosts - relievedInterest)
  const mortgageRelief = Math.min(relievedInterest * CREDIT_RATE[year], totalTax)
  const netTaxOnRental = Math.max(0, taxOnRental - mortgageRelief)

  // What is left in cash: rent less expenses, mortgage interest and tax.
  const profitAfterInterest = profit - mortgageInterest
  const netProfit = profitAfterInterest - netTaxOnRental
  const effectiveRate = profitAfterInterest > 0 ? (netTaxOnRental / profitAfterInterest) * 100 : null

  return { rentalIncome, expenses, profit, taxableProfit, lossCarriedForward, mortgageInterest, profitAfterInterest, mortgageRelief, relievedInterest, carriedForward, taxOnRental, netTaxOnRental, netProfit, effectiveRate }
}

export default function LandlordTaxCalculator() {
  // Defaults are the worked example on the page (£4,160 tax, £2,640 left), so the result shows at once.
  const [rental, setRental] = useState('18,000')
  const [mortgage, setMortgage] = useState('7,200')
  const [expenses, setExpenses] = useState('4,000')
  const [other, setOther] = useState('60,000')
  const [unused, setUnused] = useState('')
  const [region, setRegion] = useState<Region>('ruk')
  const [year, setYear] = useState<Year>('2026/27')

  const ri = parseFloat(rental.replace(/[£,\s]/g, '')) || 0
  const mi = parseFloat(mortgage.replace(/[£,\s]/g, '')) || 0
  const ex = parseFloat(expenses.replace(/[£,\s]/g, '')) || 0
  const oi = parseFloat(other.replace(/[£,\s]/g, '')) || 0
  const bf = Math.max(0, parseFloat(unused.replace(/[£,\s]/g, '')) || 0)
  const result = useMemo(() => calculate(ri, mi, ex, oi, region, year, bf), [ri, mi, ex, oi, region, year, bf])
  // A blank box is not a 0: the other income decides the rate on the rent
  const needsOther = other.trim() === '' && result.taxableProfit > 0
  const change = useMemo(() => calculate(ri, mi, ex, oi, region, '2027/28', bf).netTaxOnRental - calculate(ri, mi, ex, oi, region, '2026/27', bf).netTaxOnRental, [ri, mi, ex, oi, region, bf])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Annual Rental Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={rental} onChange={(e) => setRental(e.target.value)} placeholder="12,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Rental Income" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Mortgage Interest (annual)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={mortgage} onChange={(e) => setMortgage(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Mortgage Interest (annual)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Allowable Expenses</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={expenses} onChange={(e) => setExpenses(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Allowable Expenses" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Other Income (salary etc.)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={other} onChange={(e) => setOther(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Other Income (salary etc.)" /></div></div>
        <div><label htmlFor="ll-unused" className="block text-sm font-medium mb-2">Unused interest from earlier years (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="ll-unused" type="text" inputMode="numeric" value={unused} onChange={(e) => setUnused(e.target.value)} placeholder="0" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div><p className="text-xs text-muted-foreground mt-1">Interest that got no credit in an earlier year because your rental profit or income was too low</p></div>
      </div>
      <p className="text-xs text-muted-foreground">Own it with someone else? Enter only your share of the rent, interest and expenses. Married couples and civil partners who live together are normally taxed on half each.</p>

      <div>
        <label className="block text-sm font-medium mb-2">Where do you pay tax?</label>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setRegion('ruk')} aria-pressed={region === 'ruk'} className={`px-3 py-3 rounded-xl text-sm font-medium border ${region === 'ruk' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>England, Wales &amp; NI</button>
          <button onClick={() => setRegion('scotland')} aria-pressed={region === 'scotland'} className={`px-3 py-3 rounded-xl text-sm font-medium border ${region === 'scotland' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>Scotland</button>
        </div>
      </div>

      <div>
        <p className="block text-sm font-medium mb-2">Tax year</p>
        <div className="grid grid-cols-2 gap-2">
          {(['2026/27', '2027/28'] as const).map((y) => (
            <button key={y} onClick={() => setYear(y)} aria-pressed={year === y} className={`px-3 py-3 rounded-xl text-sm font-medium border ${year === y ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>{y}{y === '2027/28' ? ' (planned rates)' : ''}</button>
          ))}
        </div>
      </div>

      {ri > 0 && needsOther && (
        <p className="text-sm text-muted-foreground" role="status">Your taxable rental profit is {formatCurrency(result.taxableProfit)}. Enter your other income to see the tax on it. Type 0 if you have none.</p>
      )}
      {ri > 0 && !needsOther && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Rental Profit After Interest and Tax</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.netProfit)}</p>
            {result.effectiveRate !== null && <p className="text-sm text-muted-foreground mt-1">Tax as a share of profit after interest: {formatPercent(result.effectiveRate)}</p>}
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Rental Income</td><td className="text-right tabular-nums">{formatCurrency(result.rentalIncome)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Expenses</td><td className="text-right tabular-nums">-{formatCurrency(result.expenses)}</td></tr>
              <tr className="border-b border-border font-medium"><td className="py-2">Taxable Rental Profit</td><td className="text-right tabular-nums">{formatCurrency(result.taxableProfit)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income Tax on Rental Profit{region === 'scotland' ? ' (Scottish rates)' : ''}</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.taxOnRental)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-green-600">Section 24 Credit ({Math.round(CREDIT_RATE[year] * 100)}% of {formatCurrency(result.relievedInterest)})</td><td className="text-right tabular-nums text-green-600">+{formatCurrency(result.mortgageRelief)}</td></tr>
              <tr className="border-b border-border/50 font-medium"><td className="py-2 text-destructive">Tax Due on Rental</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.netTaxOnRental)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Mortgage Interest Paid</td><td className="text-right tabular-nums">-{formatCurrency(result.mortgageInterest)}</td></tr>
              <tr className="font-semibold"><td className="py-2 text-primary">Profit After Interest and Tax</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.netProfit)}</td></tr>
              {result.lossCarriedForward > 0 && <tr className="border-t border-border/50"><td className="py-2 text-muted-foreground">Rental loss carried forward to set against future rental profits</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(result.lossCarriedForward)}</td></tr>}
              {result.carriedForward > 0 && <tr className="border-t border-border/50"><td className="py-2 text-muted-foreground">Unused interest carried forward to next year</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(result.carriedForward)}</td></tr>}
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Under Section 24, mortgage interest is not deducted from rental profit. Instead you get a tax credit, 20% in 2026/27, limited to the lowest of the interest (with any unused interest from earlier years), your rental profit and your income above the Personal Allowance. Interest that misses out is carried forward.</p>
            <p className="mt-2">{region === 'scotland' ? 'From 6 April 2027 rent in Scotland is due to have its own rates: 25%, 26%, 27%, 48%, 51% and 54%, proposed in the Scottish Budget of 3 December 2026, with a credit of 24% on the interest, the same as in the rest of the UK.' : 'From 6 April 2027 rent has its own rates. Finance Act 2026 set them at 22%, 42% and 47% in England, Wales and Northern Ireland, and Budget 2026 plans to raise them to 24%, 44% and 49%, with a credit of 24% on the interest.'} The 2027/28 figures here use the planned rates, which are not law yet. {change >= 0.005 ? `On these figures the tax on your rent would be ${formatCurrency(change)} ${year === '2027/28' ? 'more than in 2026/27' : 'more in 2027/28'}.` : change <= -0.005 ? `On these figures the tax on your rent would be ${formatCurrency(-change)} ${year === '2027/28' ? 'less than in 2026/27' : 'less in 2027/28'}.` : 'On these figures the tax on your rent would not change.'}</p>
            <p className="mt-2">The figures use actual expenses; the £1,000 property allowance, which replaces expenses and cannot be combined with the finance cost credit, is not modelled.</p>
          </div>
        </div>
      )}
    </div>
  )
}
