import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import ScottishToggle from '@/components/ScottishToggle'
import { incomeTaxFor, type TaxRegion } from '@/data/scottish-income-tax'
import { ltdTakeHome } from './ContractorVsPermCalculator'

const NI_SECONDARY_THRESHOLD = 5_000
const EMPLOYER_NI_RATE = 0.15
const APPRENTICESHIP_LEVY_RATE = 0.005
// Auto-enrolment qualifying earnings band 2026/27 and the minimum employer rate
const QE_LOWER = 6_240
const QE_UPPER = 50_270
const EMPLOYER_MIN_PENSION = 0.03

// Minimum employer pension an umbrella owes on the salary it pays (not deducted in the model)
function umbrellaEmployerPension(salary: number) {
  return Math.max(0, Math.min(salary, QE_UPPER) - QE_LOWER) * EMPLOYER_MIN_PENSION
}

function employeeNI(income: number) {
  if (income <= 12_570) return 0
  if (income <= 50_270) return (income - 12_570) * 0.08
  return (50_270 - 12_570) * 0.08 + (income - 50_270) * 0.02
}

// Outside IR35 uses ltdTakeHome from the contractor vs permanent tool: a £12,570 salary, or
// less if the fees do not cover it, and the rest of the post-tax profit as dividends.

// Inside IR35 through an umbrella company: out of the assignment revenue the
// umbrella keeps its margin and pays employer NI (15% above £5,000) and, where
// passed on, the 0.5% Apprenticeship Levy, both on the salary it pays. The rest
// is gross salary taxed through PAYE. Employer pension and expenses are left out.
function umbrellaTakeHome(revenue: number, marginPerYear: number, levy: boolean, region: TaxRegion) {
  const levyRate = levy ? APPRENTICESHIP_LEVY_RATE : 0
  const available = Math.max(0, revenue - marginPerYear)
  // Up to £5,000 of salary no employer NI is due, so the first formula applies
  const salary = Math.min(available / (1 + levyRate), (available + NI_SECONDARY_THRESHOLD * EMPLOYER_NI_RATE) / (1 + EMPLOYER_NI_RATE + levyRate))
  const employerNI = Math.max(0, (salary - NI_SECONDARY_THRESHOLD) * EMPLOYER_NI_RATE)
  const incomeTax = incomeTaxFor(region, salary)
  const ni = employeeNI(salary)
  return { revenue, salary, employerNI, levy: salary * levyRate, margin: marginPerYear, incomeTax, ni, takeHome: salary - incomeTax - ni }
}

// Take-home rises with revenue, so bisect for the revenue that delivers the
// target, then round the day rate up to the next £5.
function solveRevenue(target: number, fixedCosts: number, takeHomeAt: (revenue: number) => number) {
  let lo = 0
  let hi = target * 5 + fixedCosts + 10_000
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (takeHomeAt(mid) < target) lo = mid
    else hi = mid
  }
  return hi
}

// The permanent salary with the same take-home, before pension contributions on either side
function matchingSalary(takeHome: number, region: TaxRegion) {
  return solveRevenue(takeHome, 0, (s) => s - incomeTaxFor(region, s) - employeeNI(s))
}

// `amount` is the target take-home, or the day rate itself when `fromRate` is set
function calculate(amount: number, workingDays: number, insideIR35: boolean, umbrellaMarginPerWeek = 25, apprenticeshipLevy = true, businessCosts = 0, region: TaxRegion = 'ruk', fromRate = false) {
  // Margin is charged for each week worked
  const marginPerYear = umbrellaMarginPerWeek * (workingDays / 5)
  const inside = (r: number) => umbrellaTakeHome(r, marginPerYear, apprenticeshipLevy, region)
  const outside = (r: number) => ltdTakeHome(r, businessCosts, 0, region)
  const exact = fromRate ? 0 : solveRevenue(amount, insideIR35 ? marginPerYear : businessCosts, (r) => (insideIR35 ? inside(r) : outside(r)).takeHome)
  const dayRate = fromRate ? amount : Math.ceil(exact / workingDays / 5) * 5
  const annualGross = dayRate * workingDays
  const takeHome = (insideIR35 ? inside(annualGross) : outside(annualGross)).takeHome
  return {
    dayRate, annualGross, takeHome, matchingSalary: matchingSalary(takeHome, region),
    inside: insideIR35 ? inside(annualGross) : null, outside: insideIR35 ? null : outside(annualGross),
  }
}

export default function ContractorDayRateCalculator() {
  const [fromRate, setFromRate] = useState(false)
  const [target, setTarget] = useState('60000')
  const [rate, setRate] = useState('400')
  const [days, setDays] = useState('220')
  const [ir35, setIr35] = useState(false)
  const [margin, setMargin] = useState('25')
  const [levy, setLevy] = useState(true)
  const [costs, setCosts] = useState('0')
  const [region, setRegion] = useState<TaxRegion>('ruk')

  const t = Math.max(0, parseFloat((fromRate ? rate : target).replace(/[£,\s]/g, '')) || 0)
  const d = Math.min(366, Math.max(0, parseFloat(days) || 0))
  const mg = Math.max(0, parseFloat(margin) || 0)
  const bc = Math.max(0, parseFloat(costs.replace(/[£,\s]/g, '')) || 0)
  const result = useMemo(() => calculate(t, d, ir35, mg, levy, bc, region, fromRate), [t, d, ir35, mg, levy, bc, region, fromRate])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {[{ v: false, l: 'Find the rate I need' }, { v: true, l: 'I know my day rate' }].map((o) => (
          <button aria-pressed={fromRate === o.v} key={o.l} onClick={() => setFromRate(o.v)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${fromRate === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {fromRate ? (
          <div key="rate"><label className="block text-sm font-medium mb-2">Day Rate</label>
            <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
              <input type="text" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="400" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Day Rate" /></div></div>
        ) : (
          <div key="target"><label className="block text-sm font-medium mb-2">Target Annual Take-Home</label>
            <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
              <input type="text" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="60,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Target Annual Take-Home" /></div></div>
        )}
        <div><label className="block text-sm font-medium mb-2">Working Days/Year</label>
          <input type="number" min="100" max="260" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Working Days/Year" /></div>
      </div>

      <label className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={ir35} onChange={(e) => setIr35(e.target.checked)} className="h-5 w-5 rounded border-border" />
        <span className="text-sm">Inside IR35 (paid through an umbrella company)</span>
      </label>
      <ScottishToggle region={region} onChange={setRegion} note="dividends are taxed at the same rates across the UK" />

      {ir35 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium mb-2">Umbrella Margin (£/week)</label>
            <input type="number" min="0" max="200" value={margin} onChange={(e) => setMargin(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Umbrella Margin (£/week)" /></div>
          <label className="flex items-center gap-3 cursor-pointer sm:mt-8">
            <input type="checkbox" checked={levy} onChange={(e) => setLevy(e.target.checked)} className="h-5 w-5 rounded border-border" />
            <span className="text-sm">Umbrella passes on the 0.5% Apprenticeship Levy</span>
          </label>
        </div>
      ) : (
        <div><label className="block text-sm font-medium mb-2">Business Costs (£/year)</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={costs} onChange={(e) => setCosts(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Business Costs (£/year)" /></div>
          <p className="text-xs text-muted-foreground mt-1">Accountancy, insurance and other company costs, which are not otherwise included</p></div>
      )}

      {t > 0 && d > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{fromRate ? 'Yearly Take-Home' : 'Minimum Day Rate Needed'}</p>
            <p className="text-4xl font-bold text-primary mt-1 break-words">{formatCurrency(fromRate ? result.takeHome : result.dayRate)}</p>
            <p className="text-sm text-muted-foreground mt-1">{ir35 ? 'Inside IR35 (umbrella company)' : 'Outside IR35 (Ltd company)'}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Annual Revenue</p><p className="text-lg font-bold">{formatCurrency(result.annualGross)}</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">{fromRate ? 'Take-Home a Month' : 'Take-Home'}</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(fromRate ? result.takeHome / 12 : result.takeHome)}</p></div>
          </div>
          <p className="text-sm text-center text-muted-foreground">{result.takeHome > 0 ? `Same take-home as a permanent salary of about ${formatCurrency(Math.round(result.matchingSalary / 100) * 100)}, before pension contributions on either side.` : `The ${ir35 ? 'umbrella margin uses' : 'business costs use'} up all the fees, so nothing is left to pay you.`}</p>
          <table className="w-full text-sm">
            <tbody>
              {result.outside && (
                <>
                  <tr className="border-b border-border/50"><td className="py-2">Director's salary</td><td className="text-right tabular-nums">{formatCurrency(result.outside.salary)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2 text-destructive">Employer NI on salary</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.outside.employerNI)}</td></tr>
                  {bc > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Business costs</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(bc)}</td></tr>}
                  <tr className="border-b border-border/50"><td className="py-2 text-destructive">Corporation Tax</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.outside.corpTax)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2 text-destructive">Dividend tax</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.outside.divTax)}</td></tr>
                  {result.outside.salaryTax > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income tax on salary (allowance tapered)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.outside.salaryTax)}</td></tr>}
                </>
              )}
              {result.inside && (
                <>
                  <tr className="border-b border-border/50"><td className="py-2 text-destructive">Umbrella margin</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.inside.margin)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2 text-destructive">Employer NI (15% above £5,000)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.inside.employerNI)}</td></tr>
                  {result.inside.levy > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Apprenticeship Levy (0.5%)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.inside.levy)}</td></tr>}
                  <tr className="border-b border-border/50"><td className="py-2">Gross salary</td><td className="text-right tabular-nums">{formatCurrency(result.inside.salary)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income tax</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.inside.incomeTax)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2 text-destructive">Employee NI</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.inside.ni)}</td></tr>
                </>
              )}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">
            {ir35 && result.inside
              ? `Assumes an umbrella company taking its weekly margin for each week worked, employer NI and (if ticked) the Apprenticeship Levy from the assignment rate before paying your salary, which includes your holiday pay. Pension contributions and expenses are not included: the umbrella must also auto-enrol you, and its minimum employer pension of 3% of qualifying earnings, ${formatCurrency(umbrellaEmployerPension(result.inside.salary))} a year on this salary, usually comes out of the assignment rate as well, and an employee contribution would reduce the take-home shown unless you opt out.`
              : 'Assumes a limited company paying a £12,570 salary (less if the fees do not cover it) and the rest of its profit as dividends after Corporation Tax. Pension contributions are not included, and business costs only as entered above.'}
          </p>
        </div>
      )}
    </div>
  )
}
