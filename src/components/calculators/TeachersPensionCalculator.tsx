import WholeYears from '@/components/WholeYears'
import { useState, useMemo } from 'react'
import { formatCurrency, yearsInput } from '@/utils'

// Teachers' Pension Scheme (career average, 1/57th accrual)
const ACCRUAL_RATE = 1 / 57
const COMMUTATION_FACTOR = 12
const COMMUTATION_MAX = 30 / 7
const REVALUATION = 0.032 // projection assumption: CPI 1.6% + 1.6%. Actual active revaluation was 5.4% (April 2026) and 3.3% (April 2025).
// The same projection in today's money: salary keeps pace with CPI and each slice grows 1.6% a year above it.
const REAL_REVALUATION = 0.016
// Lump Sum Allowance 2026/27 (Finance Act 2024): the most of a pension lump sum that can be paid tax-free,
// unless the member holds a protection. Any lump sum above it is taxed as income.
const LUMP_SUM_ALLOWANCE = 268_275

// Member contribution tiers from 1 April 2026 (salary bands uprated 3.8% CPI).
// Source: teacherspensions.co.uk — contribution tiers 2026/27.
// Scotland: SPPA circular 2026/03. Northern Ireland: Department of Education circular 2026/11.
// Each entry is [first pound of the next tier, rate %]. The teacher pay calculator holds the same tiers.
type Nation = 'ew' | 'scotland' | 'ni'
const CONTRIBUTION_RATES: Record<Nation, [number, number][]> = {
  ew: [[36_199, 7.4], [48_728, 8.9], [57_777, 9.9], [76_573, 10.5], [104_414, 11.6], [Infinity, 12]],
  scotland: [[36_196, 7.35], [48_725, 8.88], [57_776, 9.9], [67_976, 10.61], [92_694, 11.73], [Infinity, 12.14]],
  ni: [[36_199, 7.4], [48_728, 8.87], [57_777, 9.9], [76_573, 10.52], [104_414, 11.65], [Infinity, 12.06]],
}

// Early retirement from active service, career average section, by age when the pension starts. GAD table x-407
// (ER7) for each scheme, after a standard reduction of 3% for each year between 65 and Normal Pension Age,
// 3 years at most. In force from 1 September 2026 (England and Wales, Scotland) and 30 June 2023 (Northern Ireland).
// Source: gadfactorguidancehub.co.uk, consolidated factor workbooks tps_ew, tps_s and tps_ni.
const ER7: Record<Nation, Record<number, number>> = {
  ew: { 55: 0.637, 56: 0.663, 57: 0.691, 58: 0.721, 59: 0.753, 60: 0.787, 61: 0.824, 62: 0.863, 63: 0.906, 64: 0.952 },
  scotland: { 55: 0.631, 56: 0.658, 57: 0.686, 58: 0.716, 59: 0.748, 60: 0.783, 61: 0.82, 62: 0.861, 63: 0.904, 64: 0.951 },
  ni: { 55: 0.648, 56: 0.673, 57: 0.7, 58: 0.729, 59: 0.76, 60: 0.793, 61: 0.829, 62: 0.867, 63: 0.909, 64: 0.953 },
}
const FIRST_AGE = 55
export function earlyFactor(takeAt: number, npa: number, nation: Nation = 'ew') {
  const standard = 1 - 0.03 * Math.min(3, Math.max(0, npa - Math.max(takeAt, 65)))
  return standard * (ER7[nation][takeAt] ?? 1)
}

function calculate(salary: number, yearsService: number, yearsToRetirement: number, nation: Nation, npa: number, takeAt: number) {
  // Employee contribution rate
  const contribRate = CONTRIBUTION_RATES[nation].find(([next]) => salary < next)![1]

  const monthlyContrib = salary * (contribRate / 100) / 12
  const annualContrib = salary * (contribRate / 100)

  // Annual pension earned this year
  const thisYearPension = salary * ACCRUAL_RATE

  // Projected pension (simplified: salary held flat in cash terms, career average with revaluation),
  // in future pounds. Past service is valued at today's salary.
  let totalPension = thisYearPension * yearsService
  // Same service in today's money: salary rising with CPI, slices revalued 1.6% a year above CPI.
  let todayPension = totalPension
  // Future years
  for (let y = 0; y < yearsToRetirement; y++) {
    totalPension *= (1 + REVALUATION)
    totalPension += thisYearPension
    todayPension *= (1 + REAL_REVALUATION)
    todayPension += thisYearPension
  }

  // Taken before Normal Pension Age: the reduction comes off first, then any lump sum is worked out
  const factor = earlyFactor(takeAt, npa, nation)
  const fullPension = totalPension
  totalPension *= factor
  todayPension *= factor

  const monthlyPension = totalPension / 12
  // Optional commutation: £12 of lump sum per £1 of pension given up, lump sum capped at 25% of the
  // total value (20 x pension + lump sum). With no automatic lump sum that gives pension x 30/7.
  // Source: teacherspensions.co.uk/members/faqs/planning-retirement/calculations.aspx
  const lumpSum = totalPension * COMMUTATION_MAX
  const reducedPension = totalPension - lumpSum / COMMUTATION_FACTOR
  // Only the part within the Lump Sum Allowance is tax-free (assumes none of it used elsewhere).
  const taxFreeLumpSum = Math.min(lumpSum, LUMP_SUM_ALLOWANCE)
  const taxableLumpSum = lumpSum - taxFreeLumpSum

  return { contribRate, monthlyContrib, annualContrib, thisYearPension, totalPension, todayPension, monthlyPension, lumpSum, taxFreeLumpSum, taxableLumpSum, reducedPension, factor, fullPension }
}

export default function TeachersPensionCalculator() {
  const [salary, setSalary] = useState('40000')
  const [years, setYears] = useState('15')
  const [toRetire, setToRetire] = useState('20')
  const [nation, setNation] = useState<Nation>('ew')
  const [npaChoice, setNpaChoice] = useState('68')
  const [ageChoice, setAgeChoice] = useState('68')

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const y = Math.min(60, Math.max(0, yearsInput(years) || 0))
  const tr = Math.min(60, Math.max(0, parseInt(toRetire) || 0))
  const npa = parseInt(npaChoice)
  const takeAt = Math.min(parseInt(ageChoice), npa)
  const result = useMemo(() => calculate(s, y, tr, nation, npa, takeAt), [s, y, tr, nation, npa, takeAt])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Current Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Years Service So Far</label><input type="number" min="0" max="40" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years Service So Far" /></div>
        <div><label className="block text-sm font-medium mb-2">Years to Retirement</label><input type="number" min="0" max="40" value={toRetire} onChange={(e) => setToRetire(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years to Retirement" /><WholeYears value={toRetire} used={tr} /></div>
        <div><label className="block text-sm font-medium mb-2">Where You Teach</label><select value={nation} onChange={(e) => setNation(e.target.value as Nation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Where You Teach"><option value="ew">England or Wales</option><option value="scotland">Scotland</option><option value="ni">Northern Ireland</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Normal Pension Age</label><select value={npaChoice} onChange={(e) => setNpaChoice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Normal Pension Age"><option value="66">66</option><option value="67">67</option><option value="68">68</option></select><p className="text-xs text-muted-foreground mt-1">The same as your <a href="/calculator/state-pension-age-calculator/" className="underline">State Pension age</a></p></div>
        <div><label className="block text-sm font-medium mb-2">Age You Take the Pension</label><select value={String(takeAt)} onChange={(e) => setAgeChoice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Age You Take the Pension">{Array.from({ length: npa - FIRST_AGE + 1 }, (_, i) => FIRST_AGE + i).map((a) => <option key={a} value={a}>{a}</option>)}</select><p className="text-xs text-muted-foreground mt-1">{takeAt - tr >= 18 ? `Assumes you are ${takeAt - tr} now and teach until this age` : 'Years to Retirement is too long for this age'}</p></div>
      </div>

      {(years.trim() === '' || toRetire.trim() === '') && (
        <p className="text-sm text-muted-foreground" role="status">A blank years box counts as 0. Fill in both to see your full pension.</p>
      )}
      {s > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Projected Annual Pension at Retirement</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalPension)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyPension)}/month</p>
            <p className="text-sm mt-1">{result.factor < 1 ? `Taken at ${takeAt}: about ${Number(((1 - result.factor) * 100).toFixed(1))}% off the ${formatCurrency(result.fullPension)} payable at your Normal Pension Age of ${npa}, for life${takeAt < 57 ? '. If you first joined after 3 November 2021, the earliest age from 6 April 2028 is 57' : ''}` : `Taken at ${takeAt}, your Normal Pension Age, so there is no reduction`}</p>
            <p className="text-xs text-muted-foreground mt-2">In future pounds, with your salary held at today&apos;s level and each year&apos;s pension revalued at an assumed 3.2% a year. In today&apos;s money, with your salary rising in line with CPI and revaluation 1.6% above it: {formatCurrency(result.todayPension)} a year.</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">This Year's Accrual</p><p className="text-lg font-bold">{formatCurrency(result.thisYearPension)}/yr</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Contribution Rate</p><p className="text-lg font-bold">{result.contribRate}%</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Monthly Contribution</p><p className="text-lg font-bold">{formatCurrency(result.monthlyContrib)}</p></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Max Lump Sum (optional)</p><p className="text-lg font-bold">{formatCurrency(result.lumpSum)}</p><p className="text-xs text-muted-foreground mt-1">{result.taxableLumpSum > 0 ? `Tax-free up to the ${formatCurrency(LUMP_SUM_ALLOWANCE)} Lump Sum Allowance; the other ${formatCurrency(result.taxableLumpSum)} is taxed as income` : 'All tax-free (within the £268,275 Lump Sum Allowance)'}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Pension If You Take the Max Lump Sum</p><p className="text-lg font-bold">{formatCurrency(result.reducedPension)}/yr</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Career average scheme: 1/57th of pensionable salary accrued each year, revalued annually by CPI + 1.6% while you are an active member (5.4% in April 2026), and by CPI alone if you leave before retiring; this projection assumes 3.2% a year and continuous service. Normal Pension Age is your own State Pension age, or 65 if that is higher. The reduction for taking the pension sooner uses the factors for teachers who retire straight from teaching in the nation you choose, in force since 1 September 2026 in England, Wales and Scotland and since June 2023 in Northern Ireland. If you stop teaching before the age you take the pension, the reduction is larger: in England and Wales, 32.4% instead of 28.4% at 60 with a Normal Pension Age of 68. An increase for starting after Normal Pension Age is not included. There is no automatic lump sum: you can give up £1 of pension for every £12 of lump sum, up to 25% of the total value of your benefits, and the tax-free part is limited by the £268,275 Lump Sum Allowance (less any you have used elsewhere). All service is treated as career average at your current salary, so final salary service before April 2015 (1/80th plus an automatic lump sum, or 1/60th) is not modelled separately. That part has its own Normal Pension Age, 60 if you joined before 2007 or 65 if later, and is paid in full from then, so the reduction shown is not right for it. You can take it at that age and leave the career average part until later. This is a simplified projection.</p>
          </div>
        </div>
      )}
    </div>
  )
}
