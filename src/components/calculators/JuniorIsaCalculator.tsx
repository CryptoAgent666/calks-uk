import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const JISA_LIMIT = 9_000 // annual limit 2026/27

function calculate(monthlyDeposit: number, childAge: number, currentBalance: number, growthRate: number) {
  const yearlyDeposit = Math.min(monthlyDeposit * 12, JISA_LIMIT)
  // Whole months, so 2.5 years counts as two and a half
  const months = Math.max(0, Math.round((18 - childAge) * 12))
  const yearsRemaining = months / 12
  // A yearly rate: 5% turns £100 into £105 after 12 months. Payments go in at the end of each month
  const monthlyGrowth = Math.pow(1 + growthRate / 100, 1 / 12) - 1

  let balance = currentBalance
  let totalDeposits = currentBalance

  for (let m = 0; m < months; m++) {
    balance = balance * (1 + monthlyGrowth) + Math.min(monthlyDeposit, JISA_LIMIT / 12)
    totalDeposits += Math.min(monthlyDeposit, JISA_LIMIT / 12)
  }

  const growth = balance - totalDeposits

  return { balance, totalDeposits, growth, yearsRemaining, yearlyDeposit }
}

export default function JuniorIsaCalculator() {
  const [monthly, setMonthly] = useState('100')
  const [age, setAge] = useState('2')
  const [current, setCurrent] = useState('0')
  const [growth, setGrowth] = useState('5')

  const m = Math.max(0, parseFloat(monthly.replace(/[£,\s]/g, '')) || 0)
  const a = parseFloat(age) // NaN while the box is blank: the tool asks instead of assuming a newborn
  const ageOk = a >= 0 && a < 18
  const c = Math.max(0, parseFloat(current.replace(/[£,\s]/g, '')) || 0)
  const g = Math.max(-50, Math.min(50, parseFloat(growth) || 0))
  const noGrowth = growth.trim() === ''
  const result = useMemo(() => calculate(m, ageOk ? a : 18, c, g), [m, a, ageOk, c, g])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Monthly Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Deposit" /></div><p className="text-xs text-muted-foreground mt-1">Max £{JISA_LIMIT.toLocaleString('en-GB')}/year</p>{m * 12 > JISA_LIMIT && <p className="text-xs text-muted-foreground mt-1" role="status">Only {formatCurrency(JISA_LIMIT / 12)} a month is counted.</p>}</div>
        <div><label className="block text-sm font-medium mb-2">Child's Age</label><input type="number" min="0" max="17" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Child's Age" /></div>
        <div><label className="block text-sm font-medium mb-2">Current Balance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={current} onChange={(e) => setCurrent(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Balance" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Growth Rate (%)</label><input type="number" min="0" max="10" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Growth Rate (%)" /></div>
      </div>

      {!ageOk && <p className="text-sm text-muted-foreground" role="status">Enter the child's age, from 0 to 17. A Junior ISA becomes an adult ISA at 18.</p>}
      {ageOk && noGrowth && <p className="text-sm text-muted-foreground" role="status">Enter a growth rate to see the result. It can be 0.</p>}
      {ageOk && !noGrowth && (m > 0 || c > 0) && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Value at Age 18</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.balance)}</p>
            <p className="text-sm text-muted-foreground mt-1">{+result.yearsRemaining.toFixed(2)} {result.yearsRemaining === 1 ? 'year' : 'years'} of deposits remaining</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Deposited</p><p className="text-lg font-bold">{formatCurrency(result.totalDeposits)}</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Tax-Free Growth</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.growth)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Annual Deposit</p><p className="text-lg font-bold">{formatCurrency(result.yearlyDeposit)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Junior ISA: tax-free savings for under 18s. £{JISA_LIMIT.toLocaleString('en-GB')}/year limit. Child gains access at 18. Available as Cash or Stocks & Shares JISA. Cannot be withdrawn before 18 (except terminal illness).</p>
          </div>
        </div>
      )}
    </div>
  )
}
