import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import ScottishToggle from '@/components/ScottishToggle'
import { STUDENT_LOANS, POSTGRAD_LOAN } from '@/data/uk-paye'
import { incomeTaxFor, regionLabel, type TaxRegion } from '@/data/scottish-income-tax'
import { NMW_RATES } from '@/data/minimum-wage'

// 2026/27 rates. Annual method: the umbrella runs PAYE each pay period, but for
// steady pay across the year the annual figures come out the same or very close.
const SECONDARY_THRESHOLD = 5_000
const EMPLOYER_NI = 0.15
const LEVY_RATE = 0.005
const QE_LOWER = 6_240
const QE_UPPER = 50_270
const EMPLOYER_PENSION = 0.03

// Payroll rounds each deduction to the penny, so the payslip lines add up.
const pennies = (n: number) => Math.round(n * 100 + 1e-6) / 100

function employeeNI(pay: number) {
  if (pay <= 12_570) return 0
  if (pay <= 50_270) return (pay - 12_570) * 0.08
  return (50_270 - 12_570) * 0.08 + (pay - 50_270) * 0.02
}

// Costs the assignment income has to cover for a contractual gross salary S.
// The employee pension goes in by salary sacrifice, so employer NI, the levy,
// income tax and employee NI are all worked out on salary after the sacrifice.
function employmentCosts(salary: number, pensionPct: number, payLevy: boolean) {
  const qualifying = Math.min(Math.max(salary - QE_LOWER, 0), QE_UPPER - QE_LOWER)
  const employeePension = qualifying * (pensionPct / 100)
  const employerPension = pensionPct > 0 ? qualifying * EMPLOYER_PENSION : 0
  const taxablePay = salary - employeePension
  const employerNI = Math.max(0, taxablePay - SECONDARY_THRESHOLD) * EMPLOYER_NI
  const levy = payLevy ? taxablePay * LEVY_RATE : 0
  return { employeePension, employerPension, taxablePay, employerNI, levy, total: salary + employerPension + employerNI + levy }
}

const LOANS = { ...STUDENT_LOANS, postgrad: POSTGRAD_LOAN }
type Loan = keyof typeof LOANS

function calculate(dayRate: number, daysPerYear: number, marginPerWeek: number, pensionPct: number, payLevy: boolean, region: TaxRegion, loan: Loan = 'none') {
  const grossRevenue = dayRate * daysPerYear
  const weeksWorked = daysPerYear / 5
  const umbrellaFee = marginPerWeek * weeksWorked
  const available = Math.max(0, grossRevenue - umbrellaFee)

  // Solve for the gross salary that uses up exactly what is left after the margin.
  let lo = 0
  let hi = available
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2
    if (employmentCosts(mid, pensionPct, payLevy).total > available) hi = mid
    else lo = mid
  }
  const grossSalary = lo
  const c = employmentCosts(grossSalary, pensionPct, payLevy)

  const tax = pennies(incomeTaxFor(region, c.taxablePay))
  const ni = pennies(employeeNI(c.taxablePay))
  // The sacrifice lowers the pay that loan repayments are worked out on, as it does for NI.
  const studentLoan = pennies(Math.max(0, c.taxablePay - LOANS[loan].annual) * LOANS[loan].rate)
  const takeHome = c.taxablePay - tax - ni - studentLoan
  const pensionTotal = c.employeePension + c.employerPension
  const takeHomePct = grossRevenue > 0 ? (takeHome / grossRevenue) * 100 : 0
  // Minimum wage: holiday pay (12.07% on top of pay for work) and the pension sacrifice do not count.
  const workPayPerDay = c.taxablePay / 1.1207 / daysPerYear
  const nmwHours = workPayPerDay / NMW_RATES['21plus'].rate

  return {
    grossRevenue, weeksWorked, umbrellaFee,
    employerNI: c.employerNI, levy: c.levy, employerPension: c.employerPension,
    grossSalary, employeePension: c.employeePension, taxablePay: c.taxablePay, studentLoan,
    tax, ni, takeHome, pensionTotal, takeHomePct, workPayPerDay, nmwHours,
  }
}

export default function UmbrellaCompanyCalculator() {
  const [rate, setRate] = useState('400')
  const [days, setDays] = useState('220')
  const [margin, setMargin] = useState('25')
  const [pensionPct, setPensionPct] = useState('5')
  const [levy, setLevy] = useState(true)
  const [region, setRegion] = useState<TaxRegion>('ruk')
  const [loan, setLoan] = useState<Loan>('none')

  const r = parseFloat(rate.replace(/[£,\s]/g, '')) || 0
  const d = parseFloat(days) || 0
  const daysOk = d > 0 && d <= 366
  const m = parseFloat(margin.replace(/[£,\s]/g, '')) || 0
  const p = Math.min(100, Math.max(0, parseFloat(pensionPct) || 0))
  const result = useMemo(() => calculate(r, d || 1, m, p, levy, region, loan), [r, d, m, p, levy, region, loan])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Day Rate</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Day Rate" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Days/Year</label><input type="number" min="100" max="260" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Days/Year" /></div>
        <div><label className="block text-sm font-medium mb-2">Umbrella Margin (£/wk)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={margin} onChange={(e) => setMargin(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Umbrella Margin (£/wk)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Your Pension (%)</label><input type="number" min="0" max="20" step="0.5" value={pensionPct} onChange={(e) => setPensionPct(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Pension (%)" /></div>
      </div>
      <div><label className="block text-sm font-medium mb-2" htmlFor="umbrella-loan">Student Loan</label><select id="umbrella-loan" value={loan} onChange={(e) => setLoan(e.target.value as Loan)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">{(Object.keys(LOANS) as Loan[]).map((k) => <option key={k} value={k}>{LOANS[k].label}</option>)}</select></div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={levy} onChange={(e) => setLevy(e.target.checked)} className="h-5 w-5 rounded border-border" aria-label="Umbrella pays the Apprenticeship Levy" /><span className="text-sm">Umbrella pays the Apprenticeship Levy (0.5%, pay bill over £3m, true of almost all umbrellas)</span></label>
      <ScottishToggle region={region} onChange={setRegion} />

      {!daysOk && <p className="text-sm text-muted-foreground" role="status">Enter the days you work in a year, from 1 to 366.</p>}

      {r > 0 && daysOk && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Annual Take-Home Pay</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.takeHome)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.takeHome / 12)}/month &middot; {formatPercent(result.takeHomePct)} of assignment income &middot; plus {formatCurrency(result.pensionTotal)} into your pension</p>
          </div>
          {result.nmwHours < 8 && (
            <p className="rounded-xl bg-destructive/10 p-4 text-sm" role="status">Check the minimum wage. Without holiday pay this leaves {formatCurrency(result.workPayPerDay)} for each day worked. If you are 21 or over and work more than {(Math.floor(result.nmwHours * 10) / 10).toFixed(1)} hours a day, that is below the National Living Wage of £{NMW_RATES['21plus'].rate.toFixed(2)} an hour, which the umbrella must pay by law.</p>
          )}
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Assignment income ({d} {d === 1 ? 'day' : 'days'} x £{r})</td><td className="text-right tabular-nums font-medium">{formatCurrency(result.grossRevenue)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Umbrella margin ({formatCurrency(m)} x {result.weeksWorked.toFixed(1)} weeks)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.umbrellaFee)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Employer NI (15% above £5,000)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.employerNI)}</td></tr>
              {levy && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Apprenticeship Levy (0.5%)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.levy)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2">Employer pension (3% of qualifying earnings)</td><td className="text-right tabular-nums">-{formatCurrency(result.employerPension)}</td></tr>
              <tr className="border-b border-border font-medium"><td className="py-2">Gross Salary</td><td className="text-right tabular-nums">{formatCurrency(result.grossSalary)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Your pension by salary sacrifice ({p}% of qualifying earnings)</td><td className="text-right tabular-nums">-{formatCurrency(result.employeePension)}</td></tr>
              <tr className="border-b border-border font-medium"><td className="py-2">Taxable Pay</td><td className="text-right tabular-nums">{formatCurrency(result.taxablePay)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income Tax</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.tax)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Employee NI</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.ni)}</td></tr>
              {result.studentLoan > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Student loan ({LOANS[loan].label}, {LOANS[loan].rate * 100}% above {formatCurrency(LOANS[loan].annual)})</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.studentLoan)}</td></tr>}
              <tr className="font-semibold"><td className="py-2 text-primary">Take-Home</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.takeHome)}</td></tr>
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>2026/27 annual estimate for {regionLabel(region)}. The margin is counted once for every 5 days worked, so it is too low if you work fewer days a week. Qualifying earnings are pay between £6,240 and £50,270; setting your pension to 0% treats you as opted out, so the employer 3% stops too. Holiday pay is funded from the same assignment income, so these annual figures include it whether it is banked or rolled up at 12.07% (allowed only for irregular-hours and part-year workers, and not in Northern Ireland).</p>
          </div>
        </div>
      )}
    </div>
  )
}
