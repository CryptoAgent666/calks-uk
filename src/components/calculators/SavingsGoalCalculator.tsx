import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const MAX_MONTHS = 1200

// UK accounts quote AER, so 12 months of compounding must give exactly the AER
const monthlyFromAer = (aer: number) => Math.pow(1 + aer / 100, 1 / 12) - 1
const inflate = (goal: number, inflation: number, months: number) => goal * Math.pow(1 + inflation / 100, months / 12)

function calculate(goal: number, currentSavings: number, monthlyDeposit: number, aer: number, inflation: number) {
  const r = monthlyFromAer(aer)
  let balance = currentSavings
  let months = 0
  while (balance < inflate(goal, inflation, months) && months < MAX_MONTHS) {
    balance = balance * (1 + r) + monthlyDeposit
    months++
  }
  const target = inflate(goal, inflation, months)
  const paidIn = currentSavings + monthlyDeposit * months
  return { reached: balance >= target, months, years: Math.floor(months / 12), remMonths: months % 12, target, paidIn, interest: balance - paidIn }
}

function calcMonthlyNeeded(goal: number, currentSavings: number, aer: number, months: number, inflation: number) {
  const target = inflate(goal, inflation, months)
  if (months <= 0) return { needed: 0, target, lastYearInterest: 0 }
  const r = monthlyFromAer(aer)
  const growth = Math.pow(1 + r, months)
  const needed = Math.max(0, r === 0 ? (target - currentSavings) / months : (target - currentSavings * growth) / ((growth - 1) / r))
  // interest credited in the last 12 months, to compare with the Personal Savings Allowance
  let balance = currentSavings
  let lastYearInterest = 0
  for (let i = 0; i < months; i++) {
    if (i >= months - 12) lastYearInterest += balance * r
    balance = balance * (1 + r) + needed
  }
  return { needed, target, lastYearInterest }
}

export default function SavingsGoalCalculator() {
  const [goal, setGoal] = useState('20000')
  const [current, setCurrent] = useState('0')
  const [monthly, setMonthly] = useState('500')
  const [rate, setRate] = useState('4.5')
  const [targetYears, setTargetYears] = useState('5')
  const [inflation, setInflation] = useState('0')

  const g = parseFloat(goal.replace(/[£,\s]/g, '')) || 0
  const c = parseFloat(current.replace(/[£,\s]/g, '')) || 0
  const m = parseFloat(monthly.replace(/[£,\s]/g, '')) || 0
  const r = Math.min(100, Math.max(0, parseFloat(rate) || 0))
  const inf = Math.min(25, Math.max(0, parseFloat(inflation) || 0))
  const targetMonths = Math.round(Math.min(100, Math.max(0, parseFloat(targetYears) || 0)) * 12)

  const result = useMemo(() => calculate(g, c, m, r, inf), [g, c, m, r, inf])
  const plan = useMemo(() => calcMonthlyNeeded(g, c, r, targetMonths, inf), [g, c, r, targetMonths, inf])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Savings Goal</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="20,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Savings Goal" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Current Savings</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={current} onChange={(e) => setCurrent(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Savings" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Deposit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Interest Rate (AER %)</label><input type="number" min="0" max="15" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Interest Rate (AER %)" /></div>
        <div><label className="block text-sm font-medium mb-2">Target Time (years)</label><input type="number" min="0.5" max="40" step="0.5" value={targetYears} onChange={(e) => setTargetYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Target Time (years)" /></div>
        <div><label className="block text-sm font-medium mb-2">Raise Goal With Inflation (%)</label><input type="number" min="0" max="25" step="0.1" value={inflation} onChange={(e) => setInflation(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Raise Goal With Inflation (%)" /></div>
      </div>

      {g > 0 && rate.trim() === '' && <p className="text-sm text-muted-foreground" role="status">Enter an interest rate to see the result. It can be 0.</p>}
      {g > 0 && rate.trim() !== '' && (
        <div className="space-y-4 animate-fade-in-up">
          {(m > 0 || c > 0) && (
            <div className="rounded-2xl bg-primary/10 p-6 text-center break-words">
              {c >= g ? (
                <p className="text-lg font-bold text-primary">You already have enough for this goal</p>
              ) : result.reached ? (
                <>
                  <p className="text-sm text-muted-foreground">At {formatCurrency(m)}/month you'll reach {formatCurrency(result.target)} in</p>
                  <p className="text-3xl font-bold text-primary mt-1">{result.years > 0 ? `${result.years}y ` : ''}{result.remMonths}m</p>
                  <p className="text-sm text-muted-foreground mt-1">Paid in {formatCurrency(result.paidIn)}, interest {formatCurrency(result.interest)} before any tax</p>
                </>
              ) : (
                <p className="text-sm font-medium">At {formatCurrency(m)}/month this goal is not reached within 100 years. Save more each month or lower the goal.</p>
              )}
            </div>
          )}

          {targetMonths > 0 && (
            <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center break-words">
              <p className="text-sm text-muted-foreground">To reach {formatCurrency(plan.target)} in {targetMonths} months, save</p>
              <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(plan.needed)}<wbr />/month</p>
              {plan.lastYearInterest >= 1 && <p className="text-sm text-muted-foreground mt-1">About {formatCurrency(plan.lastYearInterest)} of interest in the last 12 months. Outside an ISA, up to £1,000 a year is tax-free at basic rate, £500 at higher rate and nothing at additional rate.</p>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
