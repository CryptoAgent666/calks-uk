import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { incomeTax, employeeNI, type TaxRegion } from '@/data/uk-paye'

// 2026/27. Income tax is worked on the year (rUK or Scottish bands). NI, the pension and the employer's
// costs are worked on each week's pay and multiplied by the weeks worked, because Class 1 NI goes by
// the pay period: 12 weeks at £700 do pay NI although £8,400 is under the yearly £12,570.
// Auto-enrolment minimum 5% of qualifying earnings (£120 to £967 a week) from the worker; under relief
// at source (usual for agency and umbrella schemes) 4% leaves net pay and the scheme claims the other
// 1% as tax relief (gov.uk: you put in £40, the government adds £10). The employer adds 3%.
const AE_LOWER_WEEK = 120
const AE_UPPER_WEEK = 967
const AE_EMPLOYEE_RATE = 0.05
const BASIC_RATE_RELIEF = 0.2
const NLW_21_PLUS = 12.71 // National Living Wage from 1 April 2026

// What the employer (agency or umbrella) pays out of the rate before the worker's gross pay: employer
// NI 15% above £96 a week, 3% pension, 0.5% apprenticeship levy, and holiday pay of 12.07% (5.6 ÷ 46.4
// weeks). Checked against HMRC's umbrella reconciliation statement: £25 × 37 hours, £15 margin, gives
// £783.09 gross (gov.uk/guidance/check-your-payslip-if-you-work-through-an-umbrella-company).
const EMPLOYER_NI_RATE = 0.15
const EMPLOYER_NI_THRESHOLD_WEEK = 96
const EMPLOYER_PENSION_RATE = 0.03
const LEVY_RATE = 0.005
const HOLIDAY_RATE = 0.1207

type Costs = 'out' | 'in'

// Under the £10,000 a year trigger (£192 a week) nobody is enrolled automatically, so no pension is counted.
const AE_TRIGGER_WEEK = 192
const qualifying = (weekly: number) => (weekly < AE_TRIGGER_WEEK ? 0 : Math.min(weekly, AE_UPPER_WEEK) - AE_LOWER_WEEK)

/** Employer NI, pension and levy on one week's gross pay. */
function employerCosts(weekly: number): number {
  return EMPLOYER_NI_RATE * Math.max(0, weekly - EMPLOYER_NI_THRESHOLD_WEEK) + EMPLOYER_PENSION_RATE * qualifying(weekly) + LEVY_RATE * weekly
}

/** The weekly gross pay (holiday pay included) that a weekly budget can fund once those costs are met. */
function grossFromBudget(budget: number): number {
  let low = 0
  let high = budget
  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2
    if (mid + employerCosts(mid) > budget) high = mid
    else low = mid
  }
  return low
}

function calculate(chargeRate: number, hoursPerWeek: number, weeksPerYear: number, agencyMarginPct: number, comparatorRate: number, region: TaxRegion = 'ruk', costs: Costs = 'out') {
  const weeklyCharge = chargeRate * hoursPerWeek
  const annualCharge = weeklyCharge * weeksPerYear
  const agencyMargin = annualCharge * (agencyMarginPct / 100)
  const weeklyBudget = weeklyCharge * (1 - agencyMarginPct / 100)
  const weeklyGross = costs === 'out' ? grossFromBudget(weeklyBudget) : weeklyBudget
  const weeklyBasic = costs === 'out' ? weeklyGross / (1 + HOLIDAY_RATE) : weeklyGross
  const grossPay = weeklyGross * weeksPerYear
  const holidayPay = (weeklyGross - weeklyBasic) * weeksPerYear
  const employerOnCosts = annualCharge - agencyMargin - grossPay
  const grossHourly = weeklyBasic / hoursPerWeek

  // PAYE deductions
  const tax = incomeTax(grossPay, region)
  const ni = employeeNI(weeklyGross, 'weekly') * weeksPerYear
  const pensionGross = AE_EMPLOYEE_RATE * qualifying(weeklyGross) * weeksPerYear
  const pension = pensionGross * (1 - BASIC_RATE_RELIEF) // what leaves your pay: 4% of qualifying earnings
  const takeHome = grossPay - tax - ni - pension

  const effectiveHourly = takeHome / (hoursPerWeek * weeksPerYear)

  // Equal treatment after 12 weeks (Agency Workers Regulations 2010 reg 5): the weekly uplift if a
  // directly recruited colleague's hourly rate is above your gross hourly rate
  const upliftPerHour = comparatorRate > 0 ? Math.max(0, comparatorRate - grossHourly) : 0
  const upliftPerWeek = upliftPerHour * hoursPerWeek

  return {
    annualCharge, agencyMargin, employerOnCosts, holidayPay, grossPay, grossHourly, tax, ni, pension, pensionGross, takeHome, effectiveHourly,
    weeklyTakeHome: takeHome / weeksPerYear,
    upliftPerHour, upliftPerWeek, upliftPerYear: upliftPerWeek * weeksPerYear,
    belowNlw: grossHourly > 0 && Math.round(grossHourly * 1e6) / 1e6 < NLW_21_PLUS,
  }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function AgencyWorkerCalculator() {
  const [rate, setRate] = useState('25')
  const [hours, setHours] = useState('37.5')
  const [weeks, setWeeks] = useState('48')
  const [margin, setMargin] = useState('15')
  const [costsRaw, setCosts] = useState('out')
  const [comparator, setComparator] = useState('')
  const [regionRaw, setRegion] = useState('ruk')

  const region: TaxRegion = regionRaw === 'scotland' ? 'scotland' : 'ruk'
  const r = parseFloat(rate) || 0
  const h = parseFloat(hours) || 0
  const w = parseFloat(weeks) || 0
  const m = Math.min(100, Math.max(0, parseFloat(margin) || 0))
  const cmp = parseFloat(comparator) || 0
  const costs: Costs = costsRaw === 'in' ? 'in' : 'out'
  const result = useMemo(() => calculate(r, h, w, m, cmp, region, costs), [r, h, w, m, cmp, region, costs])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label htmlFor="aw-rate" className="block text-sm font-medium mb-2">Charge Rate (£/hr)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="aw-rate" type="number" min="0" step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} className={`${inputClass} px-8 text-lg`} aria-label="Charge Rate (£/hr)" /></div></div>
        <div><label htmlFor="aw-hours" className="block text-sm font-medium mb-2">Hours/Week</label><input id="aw-hours" type="number" min="1" max="60" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className={inputClass} aria-label="Hours/Week" /></div>
        <div><label htmlFor="aw-weeks" className="block text-sm font-medium mb-2">Weeks worked/year</label><input id="aw-weeks" type="number" min="1" max="52" value={weeks} onChange={(e) => setWeeks(e.target.value)} className={inputClass}  aria-label="Weeks worked/year" /></div>
        <div><label htmlFor="aw-margin" className="block text-sm font-medium mb-2">Agency Margin (%)</label><input id="aw-margin" type="number" min="0" max="40" value={margin} onChange={(e) => setMargin(e.target.value)} className={inputClass} aria-label="Agency Margin (%)" /></div>
        <div className="col-span-2"><label htmlFor="aw-costs" className="block text-sm font-medium mb-2">Employer NI, holiday pay and pension</label><select id="aw-costs" value={costs} onChange={(e) => setCosts(e.target.value)} className={inputClass}><option value="out">Come out of the rate too (usual)</option><option value="in">Already inside my margin figure</option></select></div>
        <p className="col-span-2 sm:col-span-3 text-xs text-muted-foreground">Count only the weeks you work, not weeks of holiday: with all your leave taken, a full year is about 46. The 15% margin is only a starting figure, so ask for yours. Paid through an umbrella company? Enter the assignment rate from your Key Information Document as the charge rate and the umbrella's own fee as the margin (£15 on a £925 week is 1.6%).</p>
        <div className="col-span-2"><label htmlFor="aw-comparator" className="block text-sm font-medium mb-2">Comparable permanent hourly rate after 12 weeks (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="aw-comparator" type="number" min="0" step="0.5" value={comparator} onChange={(e) => setComparator(e.target.value)} placeholder="e.g. 14.50" className={`${inputClass} px-8`} aria-label="Comparable permanent hourly rate after 12 weeks" /></div></div>
        <div className="col-span-2 sm:col-span-1"><label htmlFor="aw-region" className="block text-sm font-medium mb-2">Income tax rates</label><select id="aw-region" value={region} onChange={(e) => setRegion(e.target.value)} className={inputClass}><option value="ruk">England, Wales or NI</option><option value="scotland">Scotland</option></select></div>
      </div>

      {r > 0 && h > 0 && w > 0 && result.belowNlw && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm" role="status">
          <p className="font-medium">{result.grossHourly >= NLW_21_PLUS - 0.005 ? `Just under £${NLW_21_PLUS}` : formatCurrency(result.grossHourly)} an hour is below the £{NLW_21_PLUS} National Living Wage</p>
          <p className="mt-1 text-muted-foreground">From age 21 you must be paid at least £{NLW_21_PLUS} for every hour worked (£10.85 at 18 to 20, £8.00 under 18 or for apprentices in their first year or under 19), whatever the charge rate and margin. The agency, as your employer, is responsible for it.</p>
        </div>
      )}

      {r > 0 && h > 0 && w > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Annual Take-Home</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.takeHome)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.weeklyTakeHome)}/week &middot; Effective: {formatCurrency(result.effectiveHourly)}/hr</p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Client pays (charge rate)</td><td className="text-right tabular-nums">{formatCurrency(result.annualCharge)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Agency margin ({m}%)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.agencyMargin)}</td></tr>
              {result.employerOnCosts > 0.005 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Employer NI (15%), pension (3%) and apprenticeship levy (0.5%)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.employerOnCosts)}</td></tr>}
              <tr className="border-b border-border font-medium"><td className="py-2">Your Gross Pay{result.holidayPay > 0 ? ` (${formatCurrency(result.holidayPay)} of it holiday pay)` : ''}</td><td className="text-right tabular-nums">{formatCurrency(result.grossPay)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Your basic hourly rate{costs === 'out' ? ', before holiday pay' : ''}</td><td className="text-right tabular-nums">{formatCurrency(result.grossHourly)}/hr</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income Tax</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.tax)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">NI</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.ni)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Pension (4% of qualifying earnings from your pay; {formatCurrency(result.pensionGross)} goes in with tax relief)</td><td className="text-right tabular-nums">-{formatCurrency(result.pension)}</td></tr>
              <tr className="font-semibold"><td className="py-2 text-primary">Take-Home</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.takeHome)}</td></tr>
            </tbody>
          </table>
          {cmp > 0 && (
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center">
              {result.upliftPerWeek > 0 ? (
                <>
                  <p className="text-xs text-muted-foreground">Equal-pay uplift after 12 weeks</p>
                  <p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.upliftPerWeek)}<wbr />/week</p>
                  <p className="text-xs text-muted-foreground mt-1">{formatCurrency(cmp)}/hr for a directly recruited colleague against your {formatCurrency(result.grossHourly)}/hr basic, × {h} hours; {formatCurrency(result.upliftPerYear)} over {w} weeks</p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Your basic rate of {formatCurrency(result.grossHourly)}/hr already matches or beats the comparable permanent rate of {formatCurrency(cmp)}/hr, so the 12-week equal-pay rule adds nothing.</p>
              )}
            </div>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>After 12 weeks in the same role with the same hirer you are entitled to the same basic pay, overtime rates, holiday and rest breaks as someone recruited directly (Agency Workers Regulations 2010). Pension is the 5% auto-enrolment minimum employee contribution on qualifying earnings between £120 and £967 a week, of which you pay 4% from net pay and the scheme claims 1% as basic-rate tax relief (relief at source); a net pay scheme gives the same relief through lower income tax. Your scheme may differ, and you can opt out. No pension is counted under £192 a week, because you are not enrolled automatically below that. NI and pension are worked on each week's pay, income tax on the year with no other job. {costs === 'out' ? 'Holiday pay is counted at 12.07% of basic pay, whether it is added to each payslip or kept for when you take leave. The 0.5% levy is due only from employers with a pay bill over £3 million.' : 'Holiday pay is not in these figures: it comes on top, out of the margin you entered.'}</p>
          </div>
        </div>
      )}
    </div>
  )
}
