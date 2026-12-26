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
const CONTRIBUTION_RATES = [
  { upTo: 36_198.99, rate: 7.4 },
  { upTo: 48_727.99, rate: 8.9 },
  { upTo: 57_776.99, rate: 9.9 },
  { upTo: 76_572.99, rate: 10.5 },
  { upTo: 104_413.99, rate: 11.6 },
  { upTo: Infinity, rate: 12 },
]

function calculate(salary: number, yearsService: number, yearsToRetirement: number) {
  // Employee contribution rate
  let contribRate = 7.4
  for (const band of CONTRIBUTION_RATES) {
    if (salary <= band.upTo) { contribRate = band.rate; break }
  }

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

  const monthlyPension = totalPension / 12
  // Optional commutation: £12 of lump sum per £1 of pension given up, lump sum capped at 25% of the
  // total value (20 x pension + lump sum). With no automatic lump sum that gives pension x 30/7.
  // Source: teacherspensions.co.uk/members/faqs/planning-retirement/calculations.aspx
  const lumpSum = totalPension * COMMUTATION_MAX
  const reducedPension = totalPension - lumpSum / COMMUTATION_FACTOR
  // Only the part within the Lump Sum Allowance is tax-free (assumes none of it used elsewhere).
  const taxFreeLumpSum = Math.min(lumpSum, LUMP_SUM_ALLOWANCE)
  const taxableLumpSum = lumpSum - taxFreeLumpSum

  return { contribRate, monthlyContrib, annualContrib, thisYearPension, totalPension, todayPension, monthlyPension, lumpSum, taxFreeLumpSum, taxableLumpSum, reducedPension }
}

export default function TeachersPensionCalculator() {
  const [salary, setSalary] = useState('40000')
  const [years, setYears] = useState('15')
  const [toRetire, setToRetire] = useState('20')

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const y = Math.min(60, yearsInput(years) || 0)
  const tr = Math.min(60, parseInt(toRetire) || 0)
  const result = useMemo(() => calculate(s, y, tr), [s, y, tr])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Current Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Years Service So Far</label><input type="number" min="0" max="40" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years Service So Far" /></div>
        <div><label className="block text-sm font-medium mb-2">Years to Retirement</label><input type="number" min="0" max="40" value={toRetire} onChange={(e) => setToRetire(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years to Retirement" /><WholeYears value={toRetire} used={tr} /></div>
      </div>

      {s > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Projected Annual Pension at Retirement</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalPension)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyPension)}/month</p>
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
            <p>Career average scheme: 1/57th of pensionable salary accrued each year, revalued annually by CPI + 1.6% while you are an active member (5.4% in April 2026), and by CPI alone if you leave before retiring; this projection assumes 3.2% a year and continuous service. Normal pension age is linked to State Pension age. There is no automatic lump sum: you can give up £1 of pension for every £12 of lump sum, up to 25% of the total value of your benefits, and the tax-free part is limited by the £268,275 Lump Sum Allowance (less any you have used elsewhere). All service is treated as career average at your current salary, so final salary service before April 2015 (1/80th plus an automatic lump sum, or 1/60th) is not modelled separately. This is a simplified projection.</p>
          </div>
        </div>
      )}
    </div>
  )
}
