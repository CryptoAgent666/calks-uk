import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// UK Spouse Visa minimum income requirement
const MIN_INCOME = 29_000 // from April 2024; the planned rises are paused (Appendix FM E-ECP.3.1, E-LTRP.3.1)
// Transitional rule for a partner extending with the same partner after a first successful partner (or
// fiancé) application made before 11 April 2024: £18,600, plus £3,800 for the first child and £2,400 for
// each further child who is not British or settled, capped at £29,000 (Appendix FM E-LTRP.3.5–3.8)
const OLD_MIN_INCOME = 18_600
const OLD_FIRST_CHILD = 3_800
const OLD_EXTRA_CHILD = 2_400
const IHS_ADULT = 1_035
const IHS_CHILD = 776 // under-18 rate
// Home Office fees from 8 April 2026, partner or child. A first visa from outside the UK is granted for
// 2 years 9 months; an extension inside the UK for 2 years 6 months.
const ROUTES = {
  outside: { fee: 2_064, years: 2.75, label: 'First visa, applying from outside the UK' },
  inside: { fee: 1_407, years: 2.5, label: 'Extension or switch, applying inside the UK' },
} as const
type Route = keyof typeof ROUTES
// The surcharge is charged per whole year, plus half a year for a remainder of 6 months
// or less and a full year for anything longer, so 2 years 9 months is charged as 3 years.
const ihsYears = (years: number) => {
  const whole = Math.floor(years)
  const rest = years - whole
  return whole + (rest === 0 ? 0 : rest <= 0.5 ? 0.5 : 1)
}

// Income needed: £29,000, or the transitional £18,600 plus children (capped at £29,000) for an in-UK
// extension by a partner whose first partner application was made before 11 April 2024
function incomeRequired(route: Route, transitional: boolean, hasChildren: boolean, numChildren: number) {
  if (route !== 'inside' || !transitional) return MIN_INCOME
  const kids = hasChildren ? Math.max(0, Math.floor(numChildren)) : 0
  const childAdd = kids > 0 ? OLD_FIRST_CHILD + (kids - 1) * OLD_EXTRA_CHILD : 0
  return Math.min(OLD_MIN_INCOME + childAdd, MIN_INCOME)
}

function calculate(sponsorIncome: number, applicantUkEarnings: number, savings: number, hasChildren: boolean, numChildren: number, route: Route, transitional = false, selfEmployed = false) {
  const required = incomeRequired(route, transitional, hasChildren, numChildren)
  // Appendix FM: from outside the UK only the UK partner's earnings count (E-ECP.3.2); the applicant's
  // own earnings count only for an in-UK application, from UK work they're allowed to do (E-LTRP.3.2)
  const totalIncome = sponsorIncome + (route === 'inside' ? applicantUkEarnings : 0)
  const meetsIncome = totalIncome >= required

  // Savings can be used: amount over £16,000, divided by 2.5
  const usableSavings = Math.max(0, savings - 16_000)
  const savingsAsIncome = usableSavings / 2.5
  // Self-employed income, or income from the person's own type of limited company, cannot be combined with
  // savings (Appendix FM-SE paras 13(f) and 13(j)): one or the other has to reach the figure on its own
  const effectiveIncome = !selfEmployed ? totalIncome + savingsAsIncome
    : totalIncome < required && savingsAsIncome >= required ? savingsAsIncome : totalIncome
  const meetsWithSavings = effectiveIncome >= required

  const shortfall = Math.max(0, required - effectiveIncome)
  // Savings needed in total: £16,000 plus 2.5 times the gap left by income alone
  // (or the whole figure where income and savings cannot be combined)
  const savingsNeeded = totalIncome < required ? 16_000 + (required - (selfEmployed ? 0 : totalIncome)) * 2.5 : 0
  const extraSavings = Math.max(0, savingsNeeded - savings)

  // Costs
  const { fee, years } = ROUTES[route]
  const ihsTotal = IHS_ADULT * ihsYears(years)
  const totalCost = fee + ihsTotal
  const dependantFees = hasChildren ? numChildren * (fee + IHS_CHILD * ihsYears(years)) : 0
  const grandTotal = totalCost + dependantFees

  return { required, totalIncome, effectiveIncome, meetsIncome, meetsWithSavings, shortfall, savingsNeeded, extraSavings, savingsAsIncome, ihsTotal, totalCost, dependantFees, grandTotal, fee }
}

export default function SpouseVisaCalculator() {
  const [appIncome, setAppIncome] = useState('32000')
  const [partIncome, setPartIncome] = useState('0')
  const [savings, setSavings] = useState('5000')
  const [children, setChildren] = useState(false)
  const [numChildren, setNumChildren] = useState('1') // only used once the children box is ticked, so ticking it prices one child straight away
  const [route, setRoute] = useState<Route>('outside')
  const [transitional, setTransitional] = useState(false) // only applies to an in-UK extension
  const [selfEmployed, setSelfEmployed] = useState(false)

  const ai = parseFloat(appIncome.replace(/[£,\s]/g, '')) || 0
  const pi = parseFloat(partIncome.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(savings.replace(/[£,\s]/g, '')) || 0
  const nc = Math.max(0, parseInt(numChildren) || 0)
  const incomeMissing = appIncome.trim() === '' // blank is not £0
  const result = useMemo(() => calculate(ai, pi, s, children, nc, route, transitional, selfEmployed), [ai, pi, s, children, nc, route, transitional, selfEmployed])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {(Object.entries(ROUTES) as [Route, typeof ROUTES[Route]][]).map(([k, r]) => (
          <button aria-pressed={route === k} key={k} onClick={() => setRoute(k)} className={`px-4 py-3 rounded-xl text-sm font-medium border text-left ${route === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{r.label}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">UK Sponsor Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={appIncome} onChange={(e) => setAppIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="UK Sponsor Income" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Applicant's UK Earnings</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={partIncome} onChange={(e) => setPartIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Applicant's UK Earnings" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Combined Savings</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={savings} onChange={(e) => setSavings(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Combined Savings" /></div></div>
      </div>
      {route === 'outside' && pi > 0 && <p className="text-sm text-muted-foreground">Your own earnings don't count for a first visa from outside the UK; only your UK partner's income, savings and some other income (such as pensions) do.</p>}
      {route === 'inside' && <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={transitional} onChange={(e) => setTransitional(e.target.checked)} className="h-5 w-5 mt-0.5 shrink-0 rounded border-border" /><span className="text-sm">First granted a partner (or fiancé) visa on an application made before 11 April 2024, and extending with the same partner (old £18,600 threshold)</span></label>}
      <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={selfEmployed} onChange={(e) => setSelfEmployed(e.target.checked)} className="h-5 w-5 mt-0.5 shrink-0 rounded border-border" /><span className="text-sm">Relying on self-employment, or on pay or dividends from your own or a family limited company (savings cannot be added to this income)</span></label>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={children} onChange={(e) => setChildren(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Applying with dependent children</span></label>
      {children && <div><label className="block text-sm font-medium mb-2">Number of Children</label><input type="number" min="1" max="5" value={numChildren} onChange={(e) => setNumChildren(e.target.value)} className="w-32 rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number of Children" />{nc < 1 && <p className="text-sm text-muted-foreground mt-1" role="status">Enter the number of children. Until then the figures below leave them out.</p>}</div>}

      <div className="space-y-4 animate-fade-in-up">
        <div className={`rounded-2xl p-6 text-center ${result.meetsWithSavings ? 'bg-green-100 dark:bg-green-950' : incomeMissing ? 'bg-primary/10' : 'bg-destructive/10'}`}>
          {result.meetsWithSavings ? (
            <><p className="text-lg font-bold text-green-700 dark:text-green-400">You meet the income requirement!</p><p className="text-sm text-muted-foreground mt-1">Effective income: {formatCurrency(result.effectiveIncome)} (min: £{result.required.toLocaleString('en-GB')})</p></>
          ) : incomeMissing ? (
            <><p className="text-lg font-bold text-primary">Enter your UK partner's income</p><p className="text-sm text-muted-foreground mt-1">Type 0 if they have none. The minimum is £{result.required.toLocaleString('en-GB')} a year.</p></>
          ) : (
            <><p className="text-lg font-bold text-destructive">Income requirement not met</p><p className="text-sm text-muted-foreground mt-1">Minimum: £{result.required.toLocaleString('en-GB')}. Shortfall: {formatCurrency(result.shortfall)}/year. You would need {formatCurrency(result.savingsNeeded)} in savings in total, {formatCurrency(result.extraSavings)} more than you have.</p></>
          )}
        </div>
        <div className="rounded-2xl bg-destructive/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Total Visa Cost</p>
          <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(result.grandTotal)}</p>
          <p className="text-sm text-muted-foreground mt-1">Visa fee: £{result.fee.toLocaleString('en-GB')} + IHS: {formatCurrency(result.ihsTotal)}{result.dependantFees > 0 ? ` + dependants: ${formatCurrency(result.dependantFees)}` : ''}</p>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>Minimum income: <span className="font-medium text-foreground">£{MIN_INCOME.toLocaleString('en-GB')}</span> (from April 2024). The Migration Advisory Committee reported in June 2025 and advised against the planned rise to £38,700; the figure has not changed, so £29,000 still applies.</p>
          {route === 'inside' && transitional && <p className="mt-1">Old threshold: £18,600, plus £3,800 for the first child and £2,400 for each further child who is not British or settled, capped at £29,000. It applies only if your first partner (or fiancé) application was made before 11 April 2024 and you are extending with the same partner.</p>}
          <p className="mt-1">Savings over £16,000 can supplement income (excess ÷ 2.5 added to income); they must have been held for at least 6 months. They cannot be added to self-employed income or to income from your own or a family limited company. Your own earnings count only when you apply from inside the UK.</p>
          <p className="mt-1">If your UK partner gets Carer's Allowance, PIP, Disability Living Allowance, Attendance Allowance or certain other disability or carer benefits, the minimum income figure does not apply; you instead show adequate maintenance without relying on further public funds. This calculator does not model that test.</p>
        </div>
      </div>
    </div>
  )
}
