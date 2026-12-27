import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// 2026/27 rules (gov.uk/repaying-your-student-loan/what-you-pay). Interest in year 1 uses the RPI
// set for 1 Sep 2026 to 31 Aug 2027 (4.1%); later years use the assumed RPI. Same model as the
// total-cost tab (StudentLoanTotalCostCalculator).
const RPI_2026 = 4.1
// Plan 2 cap from 1 Sep 2026, confirmed to Aug 2027 only; the model assumes it continues.
const PLAN2_CAP = 6
// Plans 1 and 4 charge the lower of RPI and Bank Rate + 1%. Bank Rate is 4.00% (since 5 Nov 2026) and is
// held there, so RPI applies unless the RPI assumption goes above 5%. Plan 5 charges RPI only.
const BANK_RATE = 4
const REPAYMENT_RATE = 0.09

type PlanId = 'plan1' | 'plan2' | 'plan4' | 'plan5'

// writeOff = years after the April you were first due to repay (gov.uk/repaying-your-student-loan/
// when-your-student-loan-gets-written-off-or-cancelled). Plan 1 loans first taken before 1 Sep 2006
// are written off at 65 instead, and Plan 4 loans first taken before 1 Aug 2007 at 65 or after 30
// years, whichever is first; neither age rule is modelled. known = published thresholds by model year
// (year 1 = 2026/27): Plan 2 is frozen at £29,385 to April 2030; Plan 1 is £28,005, Plan 4 £35,185 and
// Plan 5 £26,025 in 2027/28. After the last known year each threshold
// rises with the RPI assumption. upper = Plan 2 income at which interest reaches the maximum (frozen
// alongside the threshold).
const PLANS: Record<PlanId, { known: number[]; upper?: number; writeOff: number }> = {
  plan1: { known: [26_900, 28_005], writeOff: 25 },
  plan2: { known: [29_385, 29_385, 29_385, 29_385], upper: 52_885, writeOff: 30 },
  plan4: { known: [33_795, 35_185], writeOff: 30 },
  plan5: { known: [25_000, 26_025], writeOff: 40 },
}

// Repayment threshold (and Plan 2 upper interest threshold) in model year `year`.
function thresholdsFor(plan: PlanId, year: number, rpiAssumption: number) {
  const p = PLANS[plan]
  const last = p.known.length
  const base = p.known[Math.min(year, last) - 1]
  const uprate = Math.pow(1 + rpiAssumption / 100, Math.max(0, year - last))
  const threshold = base * uprate
  const upper = p.upper ? p.upper * (threshold / p.known[0]) : threshold
  return { threshold, upper }
}

function interestRate(plan: PlanId, rpi: number, salary: number, lower: number, upper: number) {
  if (plan === 'plan1' || plan === 'plan4') return Math.min(rpi, BANK_RATE + 1)
  if (plan !== 'plan2') return rpi
  // gov.uk: RPI + 3% x the share of the way between the thresholds, and only then the cap
  const share = Math.min(1, Math.max(0, (salary - lower) / (upper - lower)))
  return Math.min(rpi + 3 * share, PLAN2_CAP)
}

// Month-by-month repayments until the balance clears or the loan is written off.
function simulate(plan: PlanId, startBalance: number, startSalary: number, salaryGrowth: number, rpiAssumption: number, maxMonths: number) {
  const payments: number[] = []
  let balance = startBalance
  let salary = startSalary
  let months = 0
  let totalPaid = 0
  while (balance > 0.005 && months < maxMonths) {
    const year = Math.floor(months / 12) + 1
    const { threshold, upper } = thresholdsFor(plan, year, rpiAssumption)
    const rate = interestRate(plan, year === 1 ? RPI_2026 : rpiAssumption, salary, threshold, upper)
    balance += balance * (rate / 100 / 12)
    const payment = Math.min(Math.max(0, salary - threshold) * REPAYMENT_RATE / 12, balance)
    balance -= payment
    totalPaid += payment
    payments.push(payment)
    months++
    if (months % 12 === 0) salary *= 1 + salaryGrowth / 100
  }
  return { payments, totalPaid, months, writtenOff: balance > 0.005 ? balance : 0 }
}

function calculate(planId: string, balance: number, salary: number, lumpSum: number, salaryGrowth = 4, rpiAssumption = 3, investReturn = 5, yearsRepaid = 0) {
  const plan: PlanId = planId in PLANS ? (planId as PlanId) : 'plan2'
  const p = PLANS[plan]
  const maxMonths = Math.max(0, p.writeOff - yearsRepaid) * 12
  const lump = Math.min(Math.max(0, lumpSum), balance)
  const first = thresholdsFor(plan, 1, rpiAssumption)
  const firstYearRate = interestRate(plan, RPI_2026, salary, first.threshold, first.upper)
  const monthlyRepayment = Math.max(0, salary - first.threshold) * REPAYMENT_RATE / 12

  const normal = simulate(plan, balance, salary, salaryGrowth, rpiAssumption, maxMonths)
  const withLump = simulate(plan, balance - lump, salary, salaryGrowth, rpiAssumption, maxMonths)
  const totalWithLump = lump + withLump.totalPaid
  const saving = normal.totalPaid - totalWithLump
  const worthIt = saving > 0

  // Alternative: keep the loan and invest the lump sum (e.g. in an ISA, no tax on growth). To compare
  // like with like, the repay route invests each month's repayment it no longer has to make.
  const horizon = Math.max(normal.months, withLump.months)
  const g = Math.pow(1 + investReturn / 100, 1 / 12) - 1
  const investedLump = lump * Math.pow(1 + g, horizon)
  let investedSavings = 0
  for (let m = 0; m < horizon; m++) {
    const saved = (normal.payments[m] ?? 0) - (withLump.payments[m] ?? 0)
    investedSavings += saved * Math.pow(1 + g, horizon - m - 1)
  }
  const investAdvantage = investedLump - investedSavings

  return {
    monthlyRepayment, firstYearRate,
    totalPaidNormal: normal.totalPaid, monthsNormal: normal.months, writtenOffNormal: normal.writtenOff,
    repaidLump: withLump.totalPaid, totalWithLump, monthsLump: withLump.months, writtenOffLump: withLump.writtenOff,
    saving, worthIt, lump, horizon, investedLump, investedSavings, investAdvantage,
  }
}

// Full years since the first April any borrower on the plan could have been due to repay (Plan 4 2000,
// Plan 2 2016 under reg 15(2C) of SI 2009/470 as it then stood, Plan 5 2026), and always less than the write-off term. Raise each April. Plan 1 stops at
// April 2007: an earlier date means a first loan before 1 Sep 2006, written off at 65, so the age box is used.
const MAX_YEARS_REPAID: Record<PlanId, number> = { plan1: 19, plan2: 10, plan4: 26, plan5: 0 }

const moneyClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const span = (months: number) => `${Math.floor(months / 12)}y ${months % 12}m`

export default function StudentLoanEarlyRepayCalculator() {
  const [plan, setPlan] = useState('plan2')
  const [balance, setBalance] = useState('45000')
  const [salary, setSalary] = useState('35000')
  const [lump, setLump] = useState('10000')
  const [growth, setGrowth] = useState('4')
  const [rpi, setRpi] = useState('3')
  const [invest, setInvest] = useState('5')
  const [repaid, setRepaid] = useState('0')
  const [age, setAge] = useState('') // Plan 1 only, first loan before 1 Sep 2006

  const b = parseFloat(balance.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const l = parseFloat(lump.replace(/[£,\s]/g, '')) || 0
  const g = parseFloat(growth) || 0
  const r = parseFloat(rpi) || 0
  const x = parseFloat(invest) || 0
  const byAge = plan === 'plan1' && age !== ''
  const ageNum = parseInt(age) || 0
  // Written off at 65: the same as having used all but (65 - age) of the 25 years
  const yr = byAge ? PLANS.plan1.writeOff - (65 - ageNum) : parseInt(repaid) || 0
  const maxRepaid = MAX_YEARS_REPAID[plan as PlanId]
  const yearsValid = byAge ? ageNum >= 36 && ageNum <= 64 : yr >= 0 && yr <= maxRepaid
  const result = useMemo(() => calculate(plan, b, s, l, g, r, x, yr), [plan, b, s, l, g, r, x, yr])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Loan Plan</label><select value={plan} onChange={(e) => setPlan(e.target.value)} className={inputClass} aria-label="Loan Plan"><option value="plan1">Plan 1 (NI, or before Sept 2012)</option><option value="plan2">Plan 2 (Wales, or England 2012-23)</option><option value="plan4">Plan 4 (Scotland)</option><option value="plan5">Plan 5 (England from Aug 2023)</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Current Balance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={balance} onChange={(e) => setBalance(e.target.value)} className={moneyClass} aria-label="Current Balance" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className={moneyClass} aria-label="Annual Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Lump Sum to Repay</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={lump} onChange={(e) => setLump(e.target.value)} className={moneyClass} aria-label="Lump Sum to Repay" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Salary Growth (%/yr)</label><input type="number" min="0" max="10" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className={inputClass} aria-label="Salary Growth (%/yr)" /></div>
        <div><label className="block text-sm font-medium mb-2">RPI Assumption (%/yr)</label><input type="number" min="0" max="10" step="0.1" value={rpi} onChange={(e) => setRpi(e.target.value)} className={inputClass} aria-label="RPI Assumption (%/yr)" /></div>
        <div><label className="block text-sm font-medium mb-2">Investment Return (%/yr)</label><input type="number" min="0" max="12" step="0.5" value={invest} onChange={(e) => setInvest(e.target.value)} className={inputClass} aria-label="Investment Return (%/yr)" /></div>
        <div><label className="block text-sm font-medium mb-2">Years Already Repaying</label><input type="number" min="0" max={maxRepaid} value={repaid} disabled={byAge} onChange={(e) => setRepaid(e.target.value)} className={`${inputClass} disabled:opacity-50`} aria-label="Years Already Repaying" /></div>
        {plan === 'plan1' && <div className="col-span-2"><label className="block text-sm font-medium mb-2">Your Age, if Your First Loan Was Before Sept 2006</label><input type="number" min="36" max="64" value={age} onChange={(e) => setAge(e.target.value)} className={inputClass} aria-label="Your age, if your first loan was before September 2006" /><p className="text-xs text-muted-foreground mt-1">These loans are written off when you turn 65, not after 25 years. Leave blank if yours was paid later.</p></div>}
      </div>

      {!yearsValid && (
        <p className="text-sm text-orange-600">
          {byAge ? 'Enter an age from 36 to 64. At 65 a loan first paid before September 2006 is written off.' : plan === 'plan1' && yr > maxRepaid ? `Enter 0 to ${maxRepaid} full years since the first April you were due to repay. If it is longer, your first loan was paid before September 2006 and is written off at 65, so enter your age instead.` : plan === 'plan5' ? 'Plan 5 repayments started in April 2026, so enter 0 years.' : `Enter full years since the first April you were due to repay: 0 to ${maxRepaid} on ${plan.replace('plan', 'Plan ')}.${plan === 'plan2' ? ' No Plan 2 repayments were due before April 2016, even if you left your course sooner.' : ''}`}
        </p>
      )}

      {b > 0 && s > 0 && yearsValid && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-2xl p-6 text-center ${result.worthIt ? 'bg-green-100 dark:bg-green-950' : 'bg-orange-100 dark:bg-orange-950'}`}>
            {result.worthIt ? (
              <p className="text-lg font-bold text-green-700 dark:text-green-400">Repaying {formatCurrency(result.lump)} early cuts what you pay in total by {formatCurrency(result.saving)}</p>
            ) : (
              <p className="text-lg font-bold text-orange-700 dark:text-orange-400">{result.lump === 0 ? 'Enter a lump sum to compare' : <>Repaying {formatCurrency(result.lump)} early means paying {formatCurrency(-result.saving)} more in total</>}</p>
            )}
            <p className="text-sm text-muted-foreground mt-1">{result.writtenOffNormal > 0 ? `Without the lump sum, ${formatCurrency(result.writtenOffNormal)} would be written off.` : 'Without the lump sum, you would clear the loan before write-off.'}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl border border-border p-4">
              <p className="font-semibold mb-2">Without Lump Sum</p>
              <p>Repayment now: {formatCurrency(result.monthlyRepayment)}/month</p>
              <p>Total paid: {formatCurrency(result.totalPaidNormal)}</p>
              <p>Time: {span(result.monthsNormal)}</p>
              {result.writtenOffNormal > 0 && <p className="text-green-600">Written off: {formatCurrency(result.writtenOffNormal)}</p>}
            </div>
            <div className="rounded-xl border border-border p-4">
              <p className="font-semibold mb-2">With {formatCurrency(result.lump)} Lump Sum</p>
              <p>Repayment now: {formatCurrency(result.lump >= b ? 0 : result.monthlyRepayment)}/month</p>
              <p>Total paid: {formatCurrency(result.totalWithLump)} (lump sum + {formatCurrency(result.repaidLump)})</p>
              <p>Time: {span(result.monthsLump)}</p>
              {result.writtenOffLump > 0 && <p className="text-green-600">Written off: {formatCurrency(result.writtenOffLump)}</p>}
            </div>
          </div>

          {result.lump > 0 && result.horizon > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm">
              <p className="font-semibold mb-1">Invest the lump sum instead?</p>
              <p className="text-muted-foreground">Invested at {x}% a year with no tax on growth (as in an ISA), {formatCurrency(result.lump)} grows to {formatCurrency(result.investedLump)} over {span(result.horizon)}. If you repay instead and invest each repayment you no longer have to make, you build {formatCurrency(result.investedSavings)} by the same date. {result.investAdvantage > 0 ? `Investing comes out ${formatCurrency(result.investAdvantage)} ahead.` : `Repaying comes out ${formatCurrency(-result.investAdvantage)} ahead.`}</p>
            </div>
          )}

          <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground"><strong className="text-foreground">You cannot get a refund of an extra repayment</strong>, so first check when your loan would be written off. If you have more than one loan, tell the Student Loans Company which one the money is for. Postgraduate Loans are not covered in this tab.</p>

          <p className="text-xs text-muted-foreground">
            Rate in year 1: {result.firstYearRate.toFixed(2)}%. Plan 2 interest is RPI up to {formatCurrency(29385)}, rising to RPI + 3% at {formatCurrency(52885)}, and never more than 6% (the cap is confirmed only to August 2027 and assumed to continue). Plan 5 charges RPI (4.1% from September 2026); Plans 1 and 4 charge the lower of RPI and Bank Rate + 1%, which is RPI at 4.1% with Bank Rate at 4%. Later years use your RPI assumption, with Bank Rate held at 4%. The Plan 2 threshold stays at {formatCurrency(29385)} until April 2030. From April 2027 the threshold is {formatCurrency(28005)} on Plan 1, {formatCurrency(35185)} on Plan 4 and {formatCurrency(26025)} on Plan 5; later years rise with your RPI assumption. Write-off: Plan 1 after 25 years (at 65 if your first loan was before September 2006), Plans 2 and 4 after 30 years (Plan 4 at 65 if sooner, where the first loan was before August 2007), Plan 5 after 40 years, counted from the April you were first due to repay. Figures are in cash terms and ignore any investment charges.
          </p>
        </div>
      )}
    </div>
  )
}
