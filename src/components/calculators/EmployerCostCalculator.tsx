import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { NMW_RATES, NMW_RATES_2027, NMW_2027_EFFECTIVE_FROM, type NmwBand } from '@/data/minimum-wage'

// Full cost of employing someone: the statutory on-costs (employer NI, pension, Apprenticeship
// Levy) and the running costs on top. Before December 2026 the running costs were a separate
// page, employee-cost-breakdown-calculator.

// Auto-enrolment qualifying earnings band 2026/27
const QE_LOWER = 6_240
const QE_UPPER = 50_270
// Auto-enrolment earnings trigger: below it the employer contributes only if the worker opts in
const AE_TRIGGER = 10_000

// Employment Allowance 2026/27, set against the whole business's employer NI bill
const EMPLOYMENT_ALLOWANCE = 10_500

// Employer NI 2026/27: 15% above the threshold for the employee's category. Relief categories pay 0%
// up to their Upper Secondary Threshold. `band` is the minimum wage band the category points to.
const EMPLOYER_NI_RATE = 0.15 // also the Class 1A rate on taxable benefits
type NiCategory = 'standard' | 'under21' | 'apprentice' | 'veteran' | 'freeport'
const NI_CATEGORIES: Record<NiCategory, { label: string; from: number; band: NmwBand; note?: string }> = {
  standard: { label: 'Standard: 15% above £5,000', from: 5_000, band: '21plus' },
  under21: { label: 'Under 21: 0% to £50,270', from: 50_270, band: '18to20', note: 'The 0% rate ends on the 21st birthday. Automatic enrolment starts at 22, so the employer pension is due only if they ask to join.' },
  apprentice: { label: 'Apprentice under 25: 0% to £50,270', from: 50_270, band: 'apprentice', note: 'The 0% rate ends when the apprenticeship does or on the 25th birthday. The apprentice minimum wage applies under 19 or in the first year; after that the rate for their age applies. Under 22 they are not enrolled automatically, so the employer pension is due only if they ask to join.' },
  veteran: { label: 'Veteran, first year: 0% to £50,270', from: 50_270, band: '21plus', note: 'The 0% rate lasts 12 months from the first day of the first civilian job since leaving the forces, and the relief ends on 5 April 2028.' },
  freeport: { label: 'Freeport or Investment Zone', from: 25_000, band: '21plus', note: 'The 0% rate runs up to £25,000 for the first 36 months, for a new employee who spends at least 60% of working time at the tax site.' },
}

// Statutory holiday is 5.6 weeks, capped at 28 days
const HOLIDAY_WEEKS = 5.6
const HOLIDAY_DAYS_CAP = 28

// Apprenticeship Levy: 0.5% of the whole pay bill less a £15,000 allowance, so it is due only
// once the pay bill passes £3m. Past that point each extra salary adds 0.5% of itself.
const APPRENTICESHIP_LEVY_RATE = 0.005

type PensionBasis = 'qualifying' | 'whole'

interface Inputs {
  salary: number; pensionPct: number; pensionBasis: PensionBasis; category: NiCategory; hours: number; days: number
  benefits: number; training: number; equipment: number; recruitment: number; allowanceLeft: number; payBillOver3m: boolean
}

function calculate({ salary, pensionPct, pensionBasis, category, hours, days, benefits, training, equipment, recruitment, allowanceLeft, payBillOver3m }: Inputs) {
  const employerNI = Math.max(0, salary - NI_CATEGORIES[category].from) * EMPLOYER_NI_RATE
  // The allowance covers Class 1 only, so it never reduces the Class 1A on benefits
  const employmentAllowance = Math.min(employerNI, allowanceLeft)
  const qualifyingEarnings = Math.max(0, Math.min(salary, QE_UPPER) - QE_LOWER)
  const pensionablePay = pensionBasis === 'qualifying' ? qualifyingEarnings : salary
  const pension = pensionablePay * (pensionPct / 100)
  const apprenticeshipLevy = payBillOver3m ? salary * APPRENTICESHIP_LEVY_RATE : 0
  const statutoryCost = salary + employerNI - employmentAllowance + pension + apprenticeshipLevy
  const class1A = benefits * EMPLOYER_NI_RATE
  const recruitmentAmortised = recruitment / 3 // spread over 3 years
  const totalCost = statutoryCost + benefits + class1A + training + equipment + recruitmentAmortised
  const overheadPct = salary > 0 ? ((totalCost - salary) / salary) * 100 : 0
  const paidDays = days * 52
  const holidayDays = Math.min(HOLIDAY_DAYS_CAP, days * HOLIDAY_WEEKS)

  return {
    employerNI, employmentAllowance, qualifyingEarnings, pension, apprenticeshipLevy, statutoryCost, class1A, recruitmentAmortised, totalCost, overheadPct, holidayDays,
    daysWorked: paidDays - holidayDays,
    costPerHour: totalCost / (hours * 52),
    costPerDay: totalCost / paidDays,
    costPerDayWorked: totalCost / (paidDays - holidayDays),
    hourlyPay: salary / (hours * 52),
  }
}

// Pasted "£1,200" counts as 1200; a negative cost counts as zero
const money = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)
// Blank, zero or impossible hours and days fall back to full time
const between = (v: string, max: number, fallback: number) => { const n = parseFloat(v); return n > 0 ? Math.min(max, n) : fallback }

export default function EmployerCostCalculator() {
  const [salary, setSalary] = useState('35000')
  const [pension, setPension] = useState('3')
  const [training, setTraining] = useState('0')
  const [equipment, setEquipment] = useState('0')
  const [recruitment, setRecruitment] = useState('0')
  const [benefits, setBenefits] = useState('0')
  const [claimAllowance, setClaimAllowance] = useState(false)
  const [otherNI, setOtherNI] = useState('')
  const [pensionBasis, setPensionBasis] = useState<PensionBasis>('qualifying')
  const [levy, setLevy] = useState(false)
  const [category, setCategory] = useState<NiCategory>('standard')
  const [hours, setHours] = useState('37.5')
  const [days, setDays] = useState('5')

  const s = money(salary)
  const h = between(hours, 80, 37.5)
  const d = between(days, 7, 5)
  const pensionPct = Math.min(100, Math.max(0, parseFloat(pension) || 0))
  // The allowance is one sum for the whole business, so only what the other staff leave of it counts for this
  // job. A pay bill over £3m has always used it up. A blank box is not 0: ask, and take nothing off meanwhile.
  const askOtherNI = claimAllowance && !levy && otherNI.trim() === ''
  const allowanceLeft = !claimAllowance || levy || askOtherNI ? 0 : Math.max(0, EMPLOYMENT_ALLOWANCE - money(otherNI))
  const result = useMemo(() => calculate({
    salary: s, pensionPct, pensionBasis, category, hours: h, days: d, benefits: money(benefits), training: money(training),
    equipment: money(equipment), recruitment: money(recruitment), allowanceLeft, payBillOver3m: levy,
  }), [s, pensionPct, pensionBasis, category, h, d, benefits, training, equipment, recruitment, allowanceLeft, levy])

  const cat = NI_CATEGORIES[category]
  const minNow = NMW_RATES[cat.band].rate
  const min2027 = NMW_RATES_2027[cat.band]
  const annualMin = (rate: number) => rate * h * 52
  // Half a penny of tolerance: annual salaries are often rounded
  const belowNow = result.hourlyPay < minNow - 0.005
  const below2027 = !belowNow && result.hourlyPay < min2027 - 0.005

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Hours a Week</label><input type="number" min="1" max="80" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Hours a Week" /></div>
        <div><label className="block text-sm font-medium mb-2">Days a Week</label><input type="number" min="0.5" max="7" step="0.5" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Days a Week" /></div>
        <div><label className="block text-sm font-medium mb-2">Employer Pension (%)</label><input type="number" min="0" max="100" step="0.5" value={pension} onChange={(e) => setPension(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Employer Pension (%)" /><p className="text-xs text-muted-foreground mt-1">Auto-enrolment minimum: 3% of qualifying earnings</p></div>
        <div className="col-span-2"><label className="block text-sm font-medium mb-2">Employer NI Category</label><select value={category} onChange={(e) => setCategory(e.target.value as NiCategory)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Employer NI Category">{(Object.keys(NI_CATEGORIES) as NiCategory[]).map((k) => <option key={k} value={k}>{NI_CATEGORIES[k].label}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Pension Paid On</label><select value={pensionBasis} onChange={(e) => setPensionBasis(e.target.value as PensionBasis)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Pension Paid On"><option value="qualifying">Qualifying earnings</option><option value="whole">Whole salary</option></select><p className="text-xs text-muted-foreground mt-1">Qualifying earnings: £6,240 to £50,270</p></div>
        <div><label className="block text-sm font-medium mb-2">Taxable Benefits (£/yr)</label><input type="text" inputMode="decimal" value={benefits} onChange={(e) => setBenefits(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Taxable Benefits (£/yr)" /><p className="text-xs text-muted-foreground mt-1">Such as private medical cover; 15% Class 1A NI is added</p></div>
        <div><label className="block text-sm font-medium mb-2">Training (£/yr)</label><input type="text" inputMode="decimal" value={training} onChange={(e) => setTraining(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Training (£/yr)" /></div>
        <div><label className="block text-sm font-medium mb-2">Equipment (£/yr)</label><input type="text" inputMode="decimal" value={equipment} onChange={(e) => setEquipment(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Equipment (£/yr)" /><p className="text-xs text-muted-foreground mt-1">Yearly cost; spread a one-off laptop or phone over the years it lasts</p></div>
        <div><label className="block text-sm font-medium mb-2">Recruitment Cost (£)</label><input type="text" inputMode="decimal" value={recruitment} onChange={(e) => setRecruitment(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Recruitment Cost (£)" /><p className="text-xs text-muted-foreground mt-1">Spread over 3 years</p></div>
      </div>
      <div className="space-y-2">
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={claimAllowance} onChange={(e) => setClaimAllowance(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-input" /><span>Claim the Employment Allowance (up to £10,500 off employer NI)</span></label>
        {claimAllowance && !levy && (
          <div className="pl-7"><label htmlFor="ec-other-ni" className="block text-sm font-medium mb-2">Employer NI on Your Other Staff (£/yr)</label><input id="ec-other-ni" type="text" inputMode="decimal" value={otherNI} onChange={(e) => setOtherNI(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /><p className="text-xs text-muted-foreground mt-1">From your payroll, directors included. Enter 0 if no one else has employer NI</p></div>
        )}
        {claimAllowance && allowanceLeft === 0 && <p className="pl-7 text-sm text-muted-foreground" role="status">{levy ? 'With a pay bill over £3m your other staff already use the whole allowance, so nothing comes off this job.' : askOtherNI ? 'Enter that figure to take off what is left of the allowance.' : 'Your other staff already use the whole £10,500, so nothing comes off this job.'}</p>}
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={levy} onChange={(e) => setLevy(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-input" /><span>Pay bill over £3m (Apprenticeship Levy of 0.5% applies)</span></label>
      </div>

      {s > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">True Annual Cost of Employment</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalCost)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.costPerDay)}/paid day &middot; {formatCurrency(result.costPerDayWorked)}/day worked &middot; {formatCurrency(result.costPerHour)}/paid hour &middot; {result.overheadPct.toFixed(0)}% overhead</p>
            {result.totalCost === result.statutoryCost && <p className="text-xs text-muted-foreground mt-1">Salary and statutory costs only. Add your own benefits, training, equipment and recruitment costs above.</p>}
          </div>
          {belowNow && (
            <p className="rounded-xl bg-destructive/10 p-4 text-sm">This salary is {formatCurrency(result.hourlyPay)} an hour, below the {formatCurrency(minNow)} minimum wage for this choice. On {h} hours a week the lowest legal salary is {formatCurrency(annualMin(minNow))}, or {formatCurrency(annualMin(min2027))} from {NMW_2027_EFFECTIVE_FROM}.{category === 'standard' ? ' Lower rates apply under 21 and to some apprentices.' : category === 'under21' ? ` Under 18 the minimum is ${formatCurrency(NMW_RATES.under18.rate)}.` : ''}</p>
          )}
          {below2027 && (
            <p className="rounded-xl border border-border p-4 text-sm">From {NMW_2027_EFFECTIVE_FROM} the minimum wage for this choice rises to {formatCurrency(min2027)} an hour, so on {h} hours a week the salary has to be at least {formatCurrency(annualMin(min2027))}.</p>
          )}
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Salary</td><td className="text-right tabular-nums">{formatCurrency(s)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Employer NI (15% above £{cat.from.toLocaleString('en-GB')})</td><td className="text-right tabular-nums">{formatCurrency(result.employerNI)}</td></tr>
              {result.employmentAllowance > 0 && <tr className="border-b border-border/50"><td className="py-2">Employment Allowance</td><td className="text-right tabular-nums text-green-600">{formatCurrency(-result.employmentAllowance)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2">Employer pension ({pensionPct}% of {pensionBasis === 'qualifying' ? `${formatCurrency(result.qualifyingEarnings)} qualifying earnings` : 'salary'})</td><td className="text-right tabular-nums">{formatCurrency(result.pension)}</td></tr>
              {result.apprenticeshipLevy > 0 && <tr className="border-b border-border/50"><td className="py-2">Apprenticeship Levy (0.5%)</td><td className="text-right tabular-nums">{formatCurrency(result.apprenticeshipLevy)}</td></tr>}
              <tr className="border-b border-border font-medium"><td className="py-2">Salary plus statutory costs</td><td className="text-right tabular-nums">{formatCurrency(result.statutoryCost)}</td></tr>
              {result.class1A > 0 && <tr className="border-b border-border/50"><td className="py-2">Taxable benefits</td><td className="text-right tabular-nums">{formatCurrency(money(benefits))}</td></tr>}
              {result.class1A > 0 && <tr className="border-b border-border/50"><td className="py-2">Class 1A NI on benefits (15%)</td><td className="text-right tabular-nums">{formatCurrency(result.class1A)}</td></tr>}
              {money(training) > 0 && <tr className="border-b border-border/50"><td className="py-2">Training</td><td className="text-right tabular-nums">{formatCurrency(money(training))}</td></tr>}
              {money(equipment) > 0 && <tr className="border-b border-border/50"><td className="py-2">Equipment</td><td className="text-right tabular-nums">{formatCurrency(money(equipment))}</td></tr>}
              {result.recruitmentAmortised > 0 && <tr className="border-b border-border/50"><td className="py-2">Recruitment (a third of the cost)</td><td className="text-right tabular-nums">{formatCurrency(result.recruitmentAmortised)}</td></tr>}
              <tr className="font-semibold"><td className="py-2">Total</td><td className="text-right tabular-nums">{formatCurrency(result.totalCost)}</td></tr>
            </tbody>
          </table>
          <div className="rounded-xl border border-border p-4 text-xs text-muted-foreground space-y-1">
            <p>The Employment Allowance applies once to the whole business, so only what your other staff leave of it comes off this job. You cannot claim if more than half your work is in the public sector (charities excepted), if your company&rsquo;s sole director is its only employee liable for employer NI, or for household staff other than care or support workers. It covers NI on pay, not the Class 1A on benefits.</p>
            {cat.note && <p>{cat.note}{(category === 'under21' || category === 'apprentice') && s >= AE_TRIGGER && result.pension > 0 ? ` Without it the total is ${formatCurrency(result.totalCost - result.pension)}.` : ''}</p>}
            {s < AE_TRIGGER && result.pension > 0 && (
              <p>Below the £10,000 auto-enrolment earnings trigger the worker is not enrolled automatically. {s > QE_LOWER ? 'The employer pension is due only if they opt in.' : `At £${QE_LOWER.toLocaleString('en-GB')} or less you do not have to contribute even if they join.`} Without it the total is {formatCurrency(result.totalCost - result.pension)}.</p>
            )}
            <p>On {d} day{d === 1 ? '' : 's'} a week, a year has {Math.round(result.daysWorked * 10) / 10} days worked after {Math.round(result.holidayDays * 10) / 10} days of statutory holiday. A paid hour is the cost over {h} hours a week for 52 weeks.</p>
          </div>
        </div>
      )}
    </div>
  )
}
