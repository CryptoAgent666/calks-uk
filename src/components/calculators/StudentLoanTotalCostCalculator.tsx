import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// 2026/27 rules (gov.uk/repaying-your-student-loan/what-you-pay). Interest year 1 uses the RPI
// set for 1 Sep 2026 to 31 Aug 2027 (4.1%); later years use the assumed RPI.
const RPI_2026 = 4.1
// Plan 2 cap from 1 Sep 2026, confirmed to Aug 2027 only; the model assumes it continues.
const PLAN2_CAP = 6
// Plans 1 and 4 charge the lower of RPI and Bank Rate + 1%. Bank Rate is 4.00% (since 5 Nov 2026) and held there.
const BANK_RATE_PLUS_1 = 5
const REPAYMENT_RATE = 0.09

type PlanId = 'plan1' | 'plan2' | 'plan4' | 'plan5'

// Model year 1 = 2026/27. thresholds[] = published or legislated thresholds for model years
// 1, 2, ...; after the last entry the threshold rises with the RPI assumption.
// Plan 1 £28,005 (DfE, 10 Aug 2026) and Plan 5 £26,025 (DfE, 12 Nov 2026) for 2027/28.
// Plan 2 frozen at £29,385 to April 2030 (Budget 2025), upper interest threshold £52,885 kept
// for 2027/28 and assumed frozen with it. Plan 4 £35,185 for 2027/28 (Scottish Government, confirmed to payroll 25 Nov 2026).
// earliest = first April a borrower on the plan could have been due to repay.
const BASE_YEAR = 2026
const LATEST_FIRST_DUE = 2032
const PLANS: Record<PlanId, { thresholds: number[]; uppers?: number[]; writeOff: number; earliest: number }> = {
  plan1: { thresholds: [26_900, 28_005], writeOff: 25, earliest: 2000 },
  plan2: { thresholds: [29_385, 29_385, 29_385, 29_385], uppers: [52_885, 52_885, 52_885, 52_885], writeOff: 30, earliest: 2016 },
  plan4: { thresholds: [33_795, 35_185], writeOff: 30, earliest: 2000 },
  plan5: { thresholds: [25_000, 26_025], writeOff: 40, earliest: 2026 },
}

function thresholdFor(list: number[], year: number, rpiAssumption: number) {
  const n = list.length
  return year <= n ? list[year - 1] : list[n - 1] * Math.pow(1 + rpiAssumption / 100, year - n)
}

function interestRate(plan: PlanId, rpi: number, salary: number, lower: number, upper: number) {
  if (plan === 'plan1' || plan === 'plan4') return Math.min(rpi, BANK_RATE_PLUS_1)
  if (plan !== 'plan2') return rpi
  // gov.uk: RPI + 3% x the share of the way between the thresholds, and only then the cap
  const share = Math.min(1, Math.max(0, (salary - lower) / (upper - lower)))
  return Math.min(rpi + 3 * share, PLAN2_CAP)
}

// Before the first April you are due to repay you are treated as still studying:
// Plan 2 charges RPI + 3% (capped), the other plans RPI.
function studyRate(plan: PlanId, rpi: number) {
  if (plan === 'plan1' || plan === 'plan4') return Math.min(rpi, BANK_RATE_PLUS_1)
  return plan === 'plan2' ? Math.min(rpi + 3, PLAN2_CAP) : rpi
}

function calculate(startBalance: number, startSalary: number, salaryGrowth: number, planId: string, rpiAssumption = 3, firstDue = BASE_YEAR, writtenOffIn?: number) {
  const plan: PlanId = planId in PLANS ? (planId as PlanId) : 'plan2'
  const p = PLANS[plan]
  // writtenOffIn: the year a Plan 1 borrower whose first loan was paid before 1 September 2006 turns 65
  const writeOffApril = writtenOffIn ?? firstDue + p.writeOff
  // Model years left until the write-off April (the write-off falls at the end of the last one)
  const yearsLeft = writeOffApril - BASE_YEAR
  // Model year in which repayments start (1 = 2026/27)
  const startYear = Math.max(1, firstDue - BASE_YEAR + 1)
  let balance = startBalance
  let salary = startSalary
  let totalPaid = 0
  let totalInterest = 0
  let months = 0
  let firstYearRate = 0
  const maxMonths = Math.max(0, yearsLeft) * 12

  while (balance > 0 && months < maxMonths) {
    const year = Math.floor(months / 12) + 1
    const repaying = year >= startYear
    const threshold = thresholdFor(p.thresholds, year, rpiAssumption)
    const upper = p.uppers ? thresholdFor(p.uppers, year, rpiAssumption) : threshold
    const rpi = year === 1 ? RPI_2026 : rpiAssumption
    const rate = repaying ? interestRate(plan, rpi, salary, threshold, upper) : studyRate(plan, rpi)
    if (months === 0) firstYearRate = rate

    const interest = balance * (rate / 100 / 12)
    balance += interest
    totalInterest += interest
    const annualRepayment = repaying ? Math.max(0, salary - threshold) * REPAYMENT_RATE : 0
    const monthlyRepayment = Math.min(annualRepayment / 12, balance)
    balance -= monthlyRepayment
    totalPaid += monthlyRepayment
    months++
    // Starting salary is pay in the first year of repayment; it grows from then on
    if (months % 12 === 0 && repaying) salary *= (1 + salaryGrowth / 100)
  }

  const alreadyWrittenOff = yearsLeft <= 0
  const writtenOff = balance > 0 ? balance : 0
  const repaidInFull = !alreadyWrittenOff && balance <= 0
  const yearsToRepay = repaidInFull ? Math.ceil(months / 12) : yearsLeft

  return { totalPaid, totalInterest, writtenOff, repaidInFull, yearsToRepay, yearsLeft, writeOffApril, termYears: p.writeOff, alreadyWrittenOff, firstYearRate }
}

export default function StudentLoanTotalCostCalculator() {
  const [balance, setBalance] = useState('50000')
  const [salary, setSalary] = useState('28000')
  const [growth, setGrowth] = useState('4')
  const [plan, setPlan] = useState('plan2')
  const [rpi, setRpi] = useState('3')
  const [firstDue, setFirstDue] = useState(String(BASE_YEAR))
  const [age, setAge] = useState('') // Plan 1 only, first loan before 1 Sep 2006

  const b = parseFloat(balance.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const g = parseFloat(growth) || 0
  const r = parseFloat(rpi) || 0
  const planId: PlanId = plan in PLANS ? (plan as PlanId) : 'plan2'
  const earliest = PLANS[planId].earliest
  const fd = Number(firstDue)
  const fdValid = Number.isInteger(fd) && fd >= earliest && fd <= LATEST_FIRST_DUE
  // First due by April 2006 means a first loan before 1 September 2006, written off at 65. Up to April 2012 it
  // may have been (a long course that began in 2005 or earlier), so the age box is offered but not required.
  const asksAge = planId === 'plan1' && fdValid && fd <= 2012
  const needsAge = asksAge && fd <= 2006
  const ageNum = parseInt(age) || 0
  const byAge = asksAge && age !== ''
  const ageValid = byAge ? ageNum >= 36 && ageNum <= 64 : !needsAge
  const writtenOffIn = byAge && ageValid ? BASE_YEAR + 65 - ageNum : undefined
  const result = useMemo(() => calculate(b, s, g, planId, r, fdValid ? fd : BASE_YEAR, writtenOffIn), [b, s, g, planId, r, fd, fdValid, writtenOffIn])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Starting Balance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={balance} onChange={(e) => setBalance(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Starting Balance" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Starting Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Starting Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Salary Growth (%/yr)</label><input type="number" min="0" max="10" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Salary Growth (%/yr)" /></div>
        <div><label className="block text-sm font-medium mb-2">Plan</label><select value={plan} onChange={(e) => setPlan(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Plan"><option value="plan1">Plan 1 (NI, or before Sept 2012)</option><option value="plan2">Plan 2 (Wales, or England 2012-23)</option><option value="plan4">Plan 4 (Scotland)</option><option value="plan5">Plan 5 (England from Aug 2023)</option></select></div>
        <div><label className="block text-sm font-medium mb-2">RPI Assumption (%/yr)</label><input type="number" min="0" max="10" step="0.1" value={rpi} onChange={(e) => setRpi(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="RPI Assumption (%/yr)" /></div>
        <div><label className="block text-sm font-medium mb-2">First April Due to Repay</label><input type="number" min={earliest} max={LATEST_FIRST_DUE} step="1" value={firstDue} onChange={(e) => setFirstDue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="First April you were due to repay (year)" /></div>
        {asksAge && <div className="col-span-2 sm:col-span-3"><label className="block text-sm font-medium mb-2">Your Age, if Your First Loan Was Before Sept 2006</label><input type="number" min="36" max="64" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Your age, if your first loan was before September 2006" /><p className="text-xs text-muted-foreground mt-1">These loans are written off when you turn 65, not after 25 years.{needsAge ? '' : ' Leave blank if yours was paid later.'}</p></div>}
      </div>

      {!fdValid && (
        <p className="text-sm text-orange-600">Enter the year of the first April you were due to repay, the April after you left your course: for {planId.replace('plan', 'Plan ')} a year from {earliest} to {LATEST_FIRST_DUE}.{planId === 'plan5' ? ' Plan 5 repayments cannot start before April 2026.' : planId === 'plan2' ? ' No Plan 2 repayments were due before April 2016, even if you left your course sooner.' : ''}</p>
      )}

      {!ageValid && (
        <p className="text-sm text-orange-600">{byAge ? 'Enter an age from 36 to 64. At 65 a loan first paid before September 2006 is written off.' : `A loan first due in April ${fd} was first paid before September 2006, so it is written off when you turn 65. Enter your age to see the total.`}</p>
      )}

      {b > 0 && s > 0 && fdValid && ageValid && result.alreadyWrittenOff && (
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>A {planId.replace('plan', 'Plan ')} loan first due for repayment in April {fd} reached its {result.termYears}-year write-off in April {result.writeOffApril}, so nothing is left to pay.{planId === 'plan4' ? ' Plan 4 loans paid before 1 August 2007 are written off at age 65 or after 30 years, whichever comes first.' : ''}</p>
        </div>
      )}

      {b > 0 && s > 0 && fdValid && ageValid && !result.alreadyWrittenOff && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total You'll Actually Pay</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalPaid)}</p>
            <p className="text-sm text-muted-foreground mt-1">{result.repaidInFull ? `Repaid in ${result.yearsToRepay} years` : byAge ? `Written off when you turn 65, in about ${result.yearsLeft} ${result.yearsLeft === 1 ? 'year' : 'years'}` : `Written off after ${result.yearsLeft} years (April ${result.writeOffApril})`}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Original Debt</p><p className="text-lg font-bold">{formatCurrency(b)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Total Repaid</p><p className="text-lg font-bold">{formatCurrency(result.totalPaid)}</p></div>
            {result.writtenOff > 0 && <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-center"><p className="text-xs text-muted-foreground">Written Off</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.writtenOff)}</p></div>}
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Interest added over the term: {formatCurrency(result.totalInterest)}. Rate in year 1: {result.firstYearRate.toFixed(2)}%.</p>
            <p className="mt-2">{result.repaidInFull
              ? 'You\'ll repay in full before the write-off date.'
              : result.totalPaid < b
                ? `${formatCurrency(result.writtenOff)} is written off, so you pay back only ${((result.totalPaid / b) * 100).toFixed(0)}% of what you borrowed. Think of it as a graduate tax, not a traditional loan.`
                : `${formatCurrency(result.writtenOff)} is written off, but interest means you still hand over ${formatCurrency(result.totalPaid)}, ${((result.totalPaid / b) * 100).toFixed(0)}% of what you borrowed, before that happens. Think of it as a graduate tax, not a traditional loan.`}</p>
          </div>
          <p className="text-xs text-muted-foreground">
            Assumptions: the projection runs from 2026/27 to the write-off, which falls 25 (Plan 1), 30 (Plans 2 and 4) or 40 (Plan 5) years after the first April you were due to repay, or when you turn 65 for a Plan 1 loan first paid before September 2006. If that April is still to come, nothing is repaid before it and interest runs at the study rate (RPI, or RPI plus 3% capped at 6% on Plan 2). Starting salary is your pay in 2026/27, or in your first year of repayment if that is later. Interest uses RPI of 4.1% for 2026/27 and your RPI assumption after that. Plans 1 and 4 charge no more than Bank Rate plus 1%, held here at 5%. Plan 2 interest is RPI at {formatCurrency(29385)}, rising to RPI plus 3% at {formatCurrency(52885)}, and never more than 6%; the cap is confirmed only to August 2027 and is assumed to continue. The Plan 2 threshold stays at {formatCurrency(29385)} until April 2030 and then rises with RPI. From April 2027 the threshold is {formatCurrency(28005)} on Plan 1, {formatCurrency(35185)} on Plan 4 and {formatCurrency(26025)} on Plan 5, and all three rise with RPI after that. Plan 1 loans paid before 1 September 2006 are written off at age 65 instead, and Plan 4 loans paid before 1 August 2007 at 65 or after 30 years, whichever comes first. Figures are in cash terms, not adjusted for inflation.
          </p>
        </div>
      )}
    </div>
  )
}
