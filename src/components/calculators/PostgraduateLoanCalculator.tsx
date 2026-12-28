import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const PG_THRESHOLD = 21_000
const PG_RATE = 0.06
const PG_INTEREST = 6

// Undergraduate plans repaid alongside the postgraduate loan, 2026/27 thresholds (9% above each)
type UgPlan = 'none' | 'plan1' | 'plan2' | 'plan4' | 'plan5'
const UG_PLANS: Record<Exclude<UgPlan, 'none'>, { name: string; threshold: number; rate: number }> = {
  plan1: { name: 'Plan 1', threshold: 26_900, rate: 0.09 },
  plan2: { name: 'Plan 2', threshold: 29_385, rate: 0.09 },
  plan4: { name: 'Plan 4', threshold: 33_795, rate: 0.09 },
  plan5: { name: 'Plan 5', threshold: 25_000, rate: 0.09 },
}

function calculate(balance: number, salary: number, ugPlan: UgPlan = 'none', payRise = 0) {
  const annualRepayment = salary > PG_THRESHOLD ? (salary - PG_THRESHOLD) * PG_RATE : 0
  const monthlyRepayment = annualRepayment / 12
  const annualInterest = balance * (PG_INTEREST / 100)
  const monthlyInterest = annualInterest / 12
  const netReduction = annualRepayment - annualInterest
  const growingBalance = netReduction < 0

  // The undergraduate deduction is taken in addition to the postgraduate one, not instead of it
  const ug = ugPlan === 'none' ? null : UG_PLANS[ugPlan]
  const ugAnnualRepayment = ug && salary > ug.threshold ? (salary - ug.threshold) * ug.rate : 0
  const ugMonthlyRepayment = ugAnnualRepayment / 12
  const combinedMonthly = monthlyRepayment + ugMonthlyRepayment

  // Time to repay from now at this interest rate, with pay rising once a year and the threshold held at £21,000
  let months = 0
  let bal = balance
  let pay = salary
  while (bal > 0 && months < 360) {
    bal += bal * (PG_INTEREST / 100 / 12)
    bal -= Math.min(bal, Math.max(0, pay - PG_THRESHOLD) * PG_RATE / 12)
    months++
    if (months % 12 === 0) pay *= 1 + payRise / 100
  }
  const yearsToRepay = bal <= 0 ? Math.ceil(months / 12) : 0
  const writtenOff = bal > 0

  return { annualRepayment, monthlyRepayment, annualInterest, monthlyInterest, netReduction, growingBalance, yearsToRepay, writtenOff, ugAnnualRepayment, ugMonthlyRepayment, combinedMonthly }
}

export default function PostgraduateLoanCalculator() {
  const [balance, setBalance] = useState('12000')
  const [salary, setSalary] = useState('35000')
  const [ugPlan, setUgPlan] = useState<UgPlan>('none')
  const [payRise, setPayRise] = useState('3')

  const b = parseFloat(balance.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const pr = Math.min(20, Math.max(0, parseFloat(payRise) || 0))
  const result = useMemo(() => calculate(b, s, ugPlan, pr), [b, s, ugPlan, pr])
  const ug = ugPlan === 'none' ? null : UG_PLANS[ugPlan]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Postgraduate Loan Balance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={balance} onChange={(e) => setBalance(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Postgraduate Loan Balance" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Undergraduate Loan</label><select value={ugPlan} onChange={(e) => setUgPlan(e.target.value as UgPlan)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Undergraduate loan"><option value="none">None</option><option value="plan1">Plan 1 (9% over £26,900)</option><option value="plan2">Plan 2 (9% over £29,385)</option><option value="plan4">Plan 4 (9% over £33,795)</option><option value="plan5">Plan 5 (9% over £25,000)</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Pay Rise a Year (%)</label><input type="number" min="0" max="20" step="0.5" value={payRise} onChange={(e) => setPayRise(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Pay Rise a Year (%)" /><p className="text-xs text-muted-foreground mt-1">UK pay has risen about 3% a year since 2006 (ONS). Enter 0 for flat pay</p></div>
      </div>

      {b > 0 && salary.trim() === '' && <p className="text-sm text-muted-foreground" role="status">Enter your salary to see the repayments. Use 0 if you have no pay.</p>}
      {b > 0 && salary.trim() !== '' && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Monthly Repayment</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.monthlyRepayment)}</p>
            <p className="text-sm text-muted-foreground mt-1">6% of income above £{PG_THRESHOLD.toLocaleString('en-GB')}</p>
          </div>
          {ug && (
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Postgraduate loan</p><p className="text-lg font-bold">{formatCurrency(result.monthlyRepayment)}<wbr />/mo</p></div>
              <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">{ug.name} (9% over £{ug.threshold.toLocaleString('en-GB')})</p><p className="text-lg font-bold">{formatCurrency(result.ugMonthlyRepayment)}<wbr />/mo</p></div>
              <div className="rounded-xl bg-primary/10 p-3 text-center"><p className="text-xs text-muted-foreground">Total student loan deductions</p><p className="text-lg font-bold text-primary">{formatCurrency(result.combinedMonthly)}<wbr />/mo</p></div>
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Annual Repayment</p><p className="text-lg font-bold">{formatCurrency(result.annualRepayment)}</p></div>
            <div className="rounded-xl bg-destructive/10 p-3 text-center"><p className="text-xs text-muted-foreground">Annual Interest</p><p className="text-lg font-bold text-destructive">{formatCurrency(result.annualInterest)}</p></div>
            <div className={`rounded-xl p-3 text-center ${result.growingBalance ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}><p className="text-xs text-muted-foreground">Net Balance Change</p><p className={`text-lg font-bold ${result.growingBalance ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{result.netReduction > 0 ? '-' : '+'}{formatCurrency(Math.abs(result.netReduction))}/yr</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">{payRise.trim() !== '' && result.writtenOff ? 'Not repaid within 30 years' : 'Repaid in (from now)'}</p><p className={payRise.trim() === '' ? 'text-sm text-muted-foreground' : 'text-lg font-bold'}>{payRise.trim() === '' ? 'Enter a pay rise' : result.writtenOff ? 'Written off' : `${result.yearsToRepay} ${result.yearsToRepay === 1 ? 'year' : 'years'}`}</p></div>
          </div>
          {result.growingBalance && <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-3 text-sm text-orange-800 dark:text-orange-300 text-center">At today&apos;s pay your balance is growing: interest ({formatCurrency(result.annualInterest)}/yr) exceeds repayments ({formatCurrency(result.annualRepayment)}/yr).{result.writtenOff ? '' : ' It starts to fall once pay rises lift your repayments above the interest.'}</div>}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Postgraduate loan: 6% above £{PG_THRESHOLD.toLocaleString('en-GB')}, interest at RPI + 3% (7.1% from 1 September 2026), temporarily capped at {PG_INTEREST}% until 31 August 2027. Any balance left is written off 30 years after repayments start, which is the April after you finish or leave the course{payRise.trim() !== '' && `; the repayment time above assumes repayments start now, pay rises ${pr}% a year and the threshold and the interest rate stay as they are`}. Repaid alongside Plan 1/2/4/5 (not instead of). Payroll rounds each deduction down to a whole pound.</p>
            <p className="mt-2">These terms cover master&apos;s and doctoral loans from England and Wales. A postgraduate loan from Scotland is repaid on Plan 4 and one from Northern Ireland on Plan 1, so use the <a href="/calculator/student-loan-repayment-calculator/" className="text-primary underline">student loan repayment calculator</a> for those.</p>
          </div>
        </div>
      )}
    </div>
  )
}
