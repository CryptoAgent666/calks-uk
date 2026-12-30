import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { incomeTaxFor, type TaxRegion } from '@/data/scottish-income-tax'
import { employeeNI } from '@/data/uk-paye'
import ScottishToggle from '@/components/ScottishToggle'

// Auto-enrolment minimums. The Department for Work and Pensions review of 3 November 2026 keeps the
// £6,240, £50,270 and £10,000 figures for 2027/28.
const MIN_EMPLOYEE = 5
const MIN_EMPLOYER = 3
const MIN_TOTAL = 8
const MIN_TOTAL_ALL_PAY = 7 // a scheme that counts all pay can be certified at 7% in total
// A scheme that counts basic pay needs 8% with 3% from the employer if basic pay is at least 85% of all pay across
// the staff covered, otherwise 9% with 4% (SI 2010/772 reg 32E, first and second sets)
const QUALIFYING_LOWER = 6_240
const QUALIFYING_UPPER = 50_270
const AUTO_ENROL_TRIGGER = 10_000
const PERSONAL_ALLOWANCE = 12_570
const SCOTTISH_STARTER_TOP = PERSONAL_ALLOWANCE + 3_967 // pay taxed at 19%, where the 20% top-up is kept in full
const ANNUAL_ALLOWANCE = 60_000
const TAPER_THRESHOLD_INCOME = 200_000
const EMPLOYER_NI_RATE = 0.15
const EMPLOYER_NI_THRESHOLD = 5_000
const NI_FREE_SACRIFICE_2029 = 2_000 // NICs (Employer Pensions Contributions) Act 2026, from 6 April 2029

type Basis = 'qualifying' | 'basic' | 'all'
type Method = 'relief' | 'netpay' | 'sacrifice'
type Period = 'year' | 'month' | 'week'

const PERIODS: Record<Period, number> = { year: 1, month: 12, week: 52 }

function calculate(salary: number, employeePct: number, employerPct: number, basis: Basis, method: Method, region: TaxRegion, basicPay: number) {
  const pensionablePay = basis === 'all' ? salary : basis === 'basic' ? Math.min(salary, basicPay) : Math.max(0, Math.min(salary, QUALIFYING_UPPER) - QUALIFYING_LOWER)
  // The employee % is the gross contribution: under relief at source it already includes the 20% top-up
  const employeeContrib = pensionablePay * (employeePct / 100)
  const employerContrib = pensionablePay * (employerPct / 100)
  const totalContrib = employeeContrib + employerContrib

  const payAfter = salary - employeeContrib
  let taxRelief: number
  let niSaved = 0
  let extraToClaim = 0
  if (method === 'relief') {
    taxRelief = employeeContrib * 0.2
    // Relief above 20% is claimed from HMRC. Pay in the 0% and 19% bands keeps the 20% and has nothing to claim.
    const floor = Math.max(payAfter, region === 'scotland' ? SCOTTISH_STARTER_TOP : PERSONAL_ALLOWANCE)
    if (salary > floor) extraToClaim = Math.max(0, incomeTaxFor(region, salary) - incomeTaxFor(region, floor) - 0.2 * (salary - floor))
  } else {
    taxRelief = incomeTaxFor(region, salary) - incomeTaxFor(region, payAfter)
    if (method === 'sacrifice') niSaved = employeeNI(salary, 'annual') - employeeNI(payAfter, 'annual')
  }
  const takeHomeCost = employeeContrib - taxRelief - niSaved
  const employerNiSaved = method === 'sacrifice'
    ? (Math.max(0, salary - EMPLOYER_NI_THRESHOLD) - Math.max(0, payAfter - EMPLOYER_NI_THRESHOLD)) * EMPLOYER_NI_RATE
    : 0

  return { pensionablePay, employeeContrib, employerContrib, totalContrib, taxRelief, niSaved, takeHomeCost, extraToClaim, employerNiSaved }
}

export default function EmployerPensionCalculator() {
  const [salary, setSalary] = useState('30000')
  const [period, setPeriod] = useState<Period>('year')
  const [empPct, setEmpPct] = useState('5')
  const [erPct, setErPct] = useState('3')
  const [basis, setBasis] = useState<Basis>('qualifying')
  const [basic, setBasic] = useState('')
  const [method, setMethod] = useState<Method>('relief')
  const [region, setRegion] = useState<TaxRegion>('ruk')

  const pct = (v: string) => Math.min(100, Math.max(0, parseFloat(v) || 0))
  const s = Math.max(0, parseFloat(salary.replace(/[£,\s]/g, '')) || 0) * PERIODS[period]
  const ep = pct(empPct)
  const er = pct(erPct)
  // Blank means all of the pay is basic pay
  const bp = basic.trim() === '' ? s : Math.max(0, parseFloat(basic.replace(/[£,\s]/g, '')) || 0) * PERIODS[period]
  const result = useMemo(() => calculate(s, ep, er, basis, method, region, bp), [s, ep, er, basis, method, region, bp])

  const minTotal = basis === 'all' ? MIN_TOTAL_ALL_PAY : MIN_TOTAL
  const belowMinimum = result.pensionablePay > 0 && (er < MIN_EMPLOYER || ep + er < minTotal)
  // A payslip under relief at source shows the share before the 20% top-up: 4% there is 5% here
  const withRelief = ep / 0.8
  const looksNet = belowMinimum && method === 'relief' && ep > 0 && er >= MIN_EMPLOYER && withRelief + er >= minTotal - 1e-9
  const row = (label: string, value: number, strong = false, sub = false) => (
    <tr className={`border-b border-border/50 ${strong ? 'font-semibold' : ''} ${sub ? 'text-muted-foreground text-xs' : ''}`}>
      <td className={`py-2 pr-2 ${sub ? 'pl-4' : ''}`}>{label}</td>
      <td className="text-right tabular-nums">{formatCurrency(value)}</td>
      <td className="text-right tabular-nums pl-2">{formatCurrency(value / 12)}</td>
    </tr>
  )
  const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2 sm:col-span-1"><label htmlFor="erp-pay" className="block text-sm font-medium mb-2">Your Pay</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="erp-pay" type="text" inputMode="decimal" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div><p className="text-xs text-muted-foreground mt-1">Before tax</p></div>
        <div><label htmlFor="erp-period" className="block text-sm font-medium mb-2">Pay Is Per</label><select id="erp-period" value={period} onChange={(e) => setPeriod(e.target.value as Period)} className={inputClass}><option value="year">Year</option><option value="month">Month</option><option value="week">Week</option></select></div>
        <div><label htmlFor="erp-you" className="block text-sm font-medium mb-2">Your Contribution (%)</label><input id="erp-you" type="number" min="0" max="100" step="0.5" value={empPct} onChange={(e) => setEmpPct(e.target.value)} className={inputClass} /><p className="text-xs text-muted-foreground mt-1">Usually {MIN_EMPLOYEE}%; can be less if your employer pays more than {MIN_EMPLOYER}%.{method === 'relief' ? ' Include tax relief: 4% taken from your pay after tax is 5% here' : ''}</p></div>
        <div><label htmlFor="erp-er" className="block text-sm font-medium mb-2">Employer Contribution (%)</label><input id="erp-er" type="number" min="0" max="100" step="0.5" value={erPct} onChange={(e) => setErPct(e.target.value)} className={inputClass} /><p className="text-xs text-muted-foreground mt-1">Legal minimum {MIN_EMPLOYER}%</p></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label htmlFor="erp-basis" className="block text-sm font-medium mb-2">Contributions Worked Out On</label><select id="erp-basis" value={basis} onChange={(e) => setBasis(e.target.value as Basis)} className={inputClass}><option value="qualifying">Qualifying earnings</option><option value="basic">Basic pay only</option><option value="all">All pay</option></select><p className="text-xs text-muted-foreground mt-1">Qualifying earnings are pay between £{QUALIFYING_LOWER.toLocaleString('en-GB')} and £{QUALIFYING_UPPER.toLocaleString('en-GB')} a year. It depends on your scheme, so ask your employer</p></div>
        {basis === 'basic' && (
          <div><label htmlFor="erp-basic" className="block text-sm font-medium mb-2">Your Basic Pay (per {period})</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="erp-basic" type="text" inputMode="decimal" value={basic} onChange={(e) => setBasic(e.target.value)} placeholder="Same as your pay" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div><p className="text-xs text-muted-foreground mt-1">Without overtime, bonus or commission. Leave blank if all your pay is basic pay</p></div>
        )}
        <div><label htmlFor="erp-method" className="block text-sm font-medium mb-2">How Your Share Is Taken</label><select id="erp-method" value={method} onChange={(e) => setMethod(e.target.value as Method)} className={inputClass}><option value="relief">After tax (relief at source)</option><option value="netpay">Before tax (net pay)</option><option value="sacrifice">Salary sacrifice</option></select><p className="text-xs text-muted-foreground mt-1">Your payslip or pension provider will show which</p></div>
      </div>
      <ScottishToggle region={region} onChange={setRegion} />

      {s > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total Going Into Your Pension</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalContrib / 12)}<wbr />/month</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.totalContrib)}/year</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Your take-home pay falls by</p><p className="text-lg font-bold">{formatCurrency(result.takeHomeCost / 12)}</p><p className="text-xs text-muted-foreground">a month</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-center"><p className="text-xs text-muted-foreground">Your employer adds</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.employerContrib / 12)}</p><p className="text-xs text-muted-foreground">a month</p></div>
          </div>
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="border-b border-border text-muted-foreground"><th className="text-left py-2 font-medium">Contribution</th><th className="text-right py-2 font-medium">Year</th><th className="text-right py-2 pl-2 font-medium">Month</th></tr></thead>
            <tbody>
              {row(basis === 'all' ? 'Pay counted (all of it)' : basis === 'basic' ? 'Pay counted (basic pay)' : 'Pay counted (qualifying earnings)', result.pensionablePay)}
              {row(`Your contribution (${ep}%)`, result.employeeContrib)}
              {row('from your take-home pay', result.takeHomeCost, false, true)}
              {row(method === 'relief' ? 'tax relief added by the provider (20%)' : 'income tax saved', result.taxRelief, false, true)}
              {method === 'sacrifice' && row('National Insurance saved', result.niSaved, false, true)}
              {row(`Employer contribution (${er}%)`, result.employerContrib)}
              {row('Total into your pension', result.totalContrib, true)}
            </tbody>
          </table></div>
          {result.extraToClaim >= 0.005 && (
            <p className="rounded-xl border border-border p-4 text-sm">You can claim a further <strong>{formatCurrency(result.extraToClaim)}</strong> a year of tax relief from HMRC, on a Self Assessment return or through its online claim service. It is not added for you. Your real cost is then {formatCurrency((result.takeHomeCost - result.extraToClaim) / 12)} a month.</p>
          )}
          {looksNet && (
            <p className="rounded-xl border border-border p-4 text-sm">If {ep}% is what your payslip shows after tax, enter <strong>{+withRelief.toFixed(2)}%</strong>: your provider adds 20% tax relief, and that counts towards the {minTotal}% legal minimum. If {ep}% already includes tax relief, the total is below the minimum.</p>
          )}
          {belowMinimum && !looksNet && (
            <p className="rounded-xl bg-destructive/10 p-4 text-sm">This is below the legal minimum for anyone enrolled automatically: at least {MIN_EMPLOYER}% from the employer and {minTotal}% in total{basis === 'all' ? ' where the scheme counts all pay' : basis === 'basic' ? ' where the scheme counts basic pay' : ' on qualifying earnings'}.</p>
          )}
          {result.totalContrib > ANNUAL_ALLOWANCE && (
            <p className="rounded-xl bg-destructive/10 p-4 text-sm">The total is over the £{ANNUAL_ALLOWANCE.toLocaleString('en-GB')} annual allowance, so tax may be due on the excess unless you have unused allowance from the last three tax years.</p>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            {s < AUTO_ENROL_TRIGGER && <p className="font-medium text-foreground">Below £{AUTO_ENROL_TRIGGER.toLocaleString('en-GB')} a year you are not automatically enrolled, though you can still choose to join. {s > QUALIFYING_LOWER ? `Your employer must then contribute, because you earn more than £${QUALIFYING_LOWER.toLocaleString('en-GB')}.` : `Your employer does not have to contribute at £${QUALIFYING_LOWER.toLocaleString('en-GB')} or less.`}</p>}
            {method === 'netpay' && s - result.employeeContrib < PERSONAL_ALLOWANCE && <p>Pay under the £{PERSONAL_ALLOWANCE.toLocaleString('en-GB')} Personal Allowance gets no tax relief through payroll in a net pay scheme. HMRC pays a 20% top-up to low earners after the tax year ends.</p>}
            {method === 'sacrifice' && <p>Your employer pays your share as its own contribution and saves {formatCurrency(result.employerNiSaved)} a year of National Insurance. The sacrifice cannot take your pay below the minimum wage.{result.employeeContrib > NI_FREE_SACRIFICE_2029 ? ` From 6 April 2029 only the first £${NI_FREE_SACRIFICE_2029.toLocaleString('en-GB')} a year is free of National Insurance.` : ''}</p>}
            {s > TAPER_THRESHOLD_INCOME && <p>On income over £{TAPER_THRESHOLD_INCOME.toLocaleString('en-GB')} the £{ANNUAL_ALLOWANCE.toLocaleString('en-GB')} annual allowance can be tapered, to as little as £10,000.</p>}
            {basis === 'basic' && <p>A scheme on basic pay needs {MIN_TOTAL}% in total with {MIN_EMPLOYER}% from the employer if basic pay is at least 85% of all pay across the staff covered. Otherwise it needs 9% with 4% from the employer.</p>}
            <p>Automatic enrolment covers ages 22 to State Pension age. The minimum is {MIN_TOTAL}% of qualifying earnings in total, or {MIN_TOTAL_ALL_PAY}% where a scheme counts all pay, with at least {MIN_EMPLOYER}% from the employer.</p>
          </div>
        </div>
      )}
    </div>
  )
}
