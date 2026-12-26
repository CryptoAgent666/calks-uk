import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent, ukIncomeTax, ukPersonalAllowance, ukCorporationTax, ukDividendTax } from '@/utils'

type Region = 'ruk' | 'scotland'
type Route = 'umbrella' | 'company' | 'small'

// Scottish Income Tax 2026/27 (non-savings income), same bands as the hourly-to-salary
// and take-home pay calculators. Limits are gross pay for someone with the full
// £12,570 allowance.
const PERSONAL_ALLOWANCE = 12_570
const TOP_RATE_START = 125_140
const SCOTTISH_BANDS = [
  { rate: 0.19, from: 12_570, to: 16_537 },
  { rate: 0.20, from: 16_537, to: 29_526 },
  { rate: 0.21, from: 29_526, to: 43_662 },
  { rate: 0.42, from: 43_662, to: 75_000 },
  { rate: 0.45, from: 75_000, to: 125_140 },
  { rate: 0.48, from: 125_140, to: Infinity },
]

function scottishTax(gross: number, pa: number = ukPersonalAllowance(gross)): number {
  // Scottish bands apply to taxable income (after the Personal Allowance), so when the
  // allowance tapers above £100k every threshold moves down with it. £125,140 needs no
  // conversion: the allowance is nil there, so gross and taxable income coincide.
  const toTaxable = (limit: number) => (limit >= TOP_RATE_START ? limit : limit - PERSONAL_ALLOWANCE)
  const taxable = Math.max(0, gross - pa)
  let tax = 0
  for (const band of SCOTTISH_BANDS) {
    const from = toTaxable(band.from)
    const to = toTaxable(band.to)
    if (taxable > from) tax += (Math.min(taxable, to) - from) * band.rate
  }
  return tax
}

// Salary is taxed at Scottish or rest-of-UK rates; dividends use UK rates and
// bands wherever the taxpayer lives, so ukDividendTax applies in both cases.
function salaryIncomeTax(gross: number, region: Region, pa: number = ukPersonalAllowance(gross)): number {
  return region === 'scotland' ? scottishTax(gross, pa) : ukIncomeTax(gross, pa)
}

function calculateOutside(dayRate: number, daysPerYear: number, expenses: number, region: Region = 'ruk') {
  const revenue = dayRate * daysPerYear
  const profit = revenue - expenses
  // The £12,570 salary and the employer NI on it are deductible expenses, so
  // corporation tax is charged on what is left, not on the full profit. It also
  // needs marginal relief between £50k and £250k, and the dividends drawn at a
  // typical contractor day rate run past the basic band into 35.75%.
  // On a small profit the salary is cut so that salary plus employer NI on it
  // (15% above £5,000) never exceeds the profit available to pay them.
  const optimalSalary = Math.min(12_570, Math.max(0, Math.min(profit, (profit + 5_000 * 0.15) / 1.15)))
  const employerNI = Math.max(0, (optimalSalary - 5_000) * 0.15)
  const corpProfit = Math.max(0, profit - optimalSalary - employerNI)
  const corpTax = ukCorporationTax(corpProfit)
  const dividendIncome = corpProfit - corpTax
  const dividendTax = ukDividendTax(dividendIncome, optimalSalary)
  // The salary is only tax-free while the Personal Allowance covers it. Salary
  // plus dividends over £100,000 tapers the allowance (gone at £125,140), and
  // the uncovered part of the £12,570 salary is taxed at 20% (19% to 20% at
  // Scottish rates): up to £2,514.
  const salaryTax = salaryIncomeTax(optimalSalary, region, ukPersonalAllowance(optimalSalary + dividendIncome))

  const takeHome = optimalSalary - salaryTax + dividendIncome - dividendTax
  // Tax and NI only (Corporation Tax, employer NI, income tax, dividend tax) as a
  // share of the fee: business expenses are a cost, not a tax.
  const taxAndNI = Math.max(0, profit) - takeHome

  return { revenue, profit, corpTax, salaryTax, dividendTax, takeHome, effectiveRate: revenue > 0 ? (taxAndNI / revenue) * 100 : 0 }
}

function calculateInside(dayRate: number, daysPerYear: number, region: Region = 'ruk', route: Route = 'umbrella', expenses = 0) {
  const gross = dayRate * daysPerYear
  // Inside IR35 the fee-payer or umbrella settles employer NI out of the
  // assignment rate before paying the deemed salary, so it comes off the top:
  // salary + (salary − £5,000) × 15% = the rate. Computing employer NI but not
  // deducting it flattered the inside figure enough to make inside IR35 look
  // better paid than outside, which inverted the whole point of the page.
  // Paid to the contractor's own company by a public, medium or large client's fee-payer, employer NI
  // goes on top of the fee and may not be deducted from it (GOV.UK, deemed employer responsibilities).
  // The whole fee is then taxed as pay, and the company's own costs come out of what is left.
  // With a small client the contractor's company works out a deemed payment itself: 95% of the fee
  // less employer NI. The other 5% is there for its running costs (GOV.UK, how to calculate the
  // deemed employment payment).
  const allowance = route === 'small' ? gross * 0.05 : 0
  const base = gross - allowance
  const salary = route === 'company' ? base : base > 0 ? Math.min(base, (base + 5_000 * 0.15) / 1.15) : 0
  const employerNI = Math.max(0, (salary - 5_000) * 0.15)
  // Running costs come out of the 5% first. What is left of it is company profit, drawn as a dividend
  // like the profit outside IR35, so that the two figures can be compared.
  const spare = allowance - (route === 'umbrella' ? 0 : expenses)
  const corpTax = spare > 0 ? ukCorporationTax(spare) : 0
  const dividend = Math.max(0, spare - corpTax)
  const dividendTax = ukDividendTax(dividend, salary)
  const tax = salaryIncomeTax(salary, region, ukPersonalAllowance(salary + dividend))
  let ni = 0
  if (salary > 12_570) {
    if (salary <= 50_270) ni = (salary - 12_570) * 0.08
    else ni = (50_270 - 12_570) * 0.08 + (salary - 50_270) * 0.02
  }
  const takeHome = Math.max(0, salary - tax - ni + spare - corpTax - dividendTax)
  const taxAndNI = tax + ni + corpTax + dividendTax + (route === 'company' ? 0 : employerNI)
  return { gross, tax, ni, employerNI, takeHome, effectiveRate: gross > 0 ? (taxAndNI / gross) * 100 : 0 }
}

export default function IR35Calculator() {
  const [dayRate, setDayRate] = useState('500')
  const [days, setDays] = useState('220')
  const [expenses, setExpenses] = useState('5000')
  const [region, setRegion] = useState<Region>('ruk')
  const [route, setRoute] = useState<Route>('umbrella')
  const ownCompany = route !== 'umbrella'

  const dr = parseFloat(dayRate) || 0
  const d = parseFloat(days) || 0
  const ex = Math.max(0, parseFloat(expenses.replace(/[£,\s]/g, '')) || 0)

  const outside = useMemo(() => calculateOutside(dr, d, ex, region), [dr, d, ex, region])
  const inside = useMemo(() => calculateInside(dr, d, region, route, ex), [dr, d, region, route, ex])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Day Rate</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="number" min="0" value={dayRate} onChange={(e) => setDayRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Day Rate" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Working Days/Year</label>
          <input type="number" min="1" max="365" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Working Days/Year" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">{ownCompany ? 'Annual Company Expenses' : 'Annual Expenses (outside IR35)'}</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={expenses} onChange={(e) => setExpenses(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label={ownCompany ? 'Annual Company Expenses' : 'Annual Expenses (outside IR35)'} /></div>
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium mb-2">Inside IR35, Paid Through</label>
        <select value={route} onChange={(e) => setRoute(e.target.value as Route)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Inside IR35, paid through">
          <option value="umbrella">Umbrella company</option>
          <option value="company">My own company, paid by a larger client or agency</option>
          <option value="small">My own company, small client</option>
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium mb-2">Income Tax Rates</label>
        <select value={region} onChange={(e) => setRegion(e.target.value as Region)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Income tax rates">
          <option value="ruk">England, Wales or N. Ireland</option>
          <option value="scotland">Scotland</option>
        </select>
      </div>

      {dr > 0 && d > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center">
              <p className="text-sm font-medium text-green-800 dark:text-green-300">Outside IR35</p>
              <p className="text-2xl font-bold text-green-700 dark:text-green-400 mt-2">{formatCurrency(outside.takeHome)}</p>
              <p className="text-xs text-muted-foreground mt-1">Tax and NI: {formatPercent(outside.effectiveRate)} of the fee</p>
            </div>
            <div className="rounded-2xl bg-destructive/10 p-6 text-center">
              <p className="text-sm font-medium text-destructive">Inside IR35</p>
              <p className="text-2xl font-bold text-destructive mt-2">{formatCurrency(inside.takeHome)}</p>
              <p className="text-xs text-muted-foreground mt-1">Tax and NI: {formatPercent(inside.effectiveRate)} of the fee</p>
            </div>
          </div>

          <div className="rounded-xl bg-primary/10 p-4 text-center">
            <p className="text-sm text-muted-foreground">Annual Difference</p>
            <p className="text-2xl font-bold text-primary">{formatCurrency(Math.abs(outside.takeHome - inside.takeHome))}</p>
            <p className="text-xs text-muted-foreground">more per year {outside.takeHome >= inside.takeHome ? 'outside' : 'inside'} IR35</p>
          </div>

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Note:</p>
            <p>Outside IR35: £12,570 salary plus all remaining profit paid out as dividends in the year, after Corporation Tax. Tax and NI percentages exclude your business expenses.</p>
            {!ownCompany && <p>Enter only expenses that would stop if you moved to an umbrella, such as accountancy and insurance. Travel you would pay for either way also comes out of the inside figure.</p>}
            {route === 'small' && <p>Inside IR35 with a small client: your company pays you 95% of the fee, less employer NI, as salary with PAYE income tax and employee NI. Your company expenses come out of the other 5%, and any above that come out of your pay after tax. If some of the 5% is left, it is paid to you as a dividend after Corporation Tax. Employer pension contributions, and costs that an employee could claim, would lower the tax here too.</p>}
            {route === 'company' && <p>Inside IR35: the fee-payer takes PAYE income tax and employee NI off the whole fee to your company and pays employer NI on top of it. Your company expenses then come out of the rest.</p>}
            {route === 'umbrella' && <p>Inside IR35: umbrella-style pay, where employer NI (15%) comes out of the day rate, then PAYE income tax and employee NI. Apprenticeship Levy and umbrella margin are not included.</p>}
            <p>Salary is taxed at {region === 'scotland' ? 'Scottish' : 'England, Wales and Northern Ireland'} income tax rates for 2026/27. Dividends are taxed at UK rates wherever you live.</p>
            <p>Leaving profit in the company or paying employer pension contributions would lower the tax outside IR35.</p>
            <p>This is a simplified estimate. Actual figures depend on individual circumstances.</p>
          </div>
        </div>
      )}
    </div>
  )
}
