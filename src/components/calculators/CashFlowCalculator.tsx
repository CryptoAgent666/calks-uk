import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const MIN_MONTHS = 1
const MAX_MONTHS = 24

function clampMonths(value: string) {
  const parsed = parseInt(value)
  return Number.isNaN(parsed) ? 12 : Math.min(MAX_MONTHS, Math.max(MIN_MONTHS, parsed))
}

function calculate(openingBalance: number, months: { income: number; expenses: number }[], oneOffPayment = 0) {
  let balance = openingBalance
  const schedule: { month: number; income: number; expenses: number; net: number; balance: number }[] = []
  let lowestBalance = openingBalance
  let lowestMonth = 0

  months.forEach((m, i) => {
    const net = m.income - m.expenses
    balance += net
    if (balance < lowestBalance) { lowestBalance = balance; lowestMonth = i + 1 }
    schedule.push({ month: i + 1, income: m.income, expenses: m.expenses, net, balance })
  })

  const totalIncome = months.reduce((s, m) => s + m.income, 0)
  const totalExpenses = months.reduce((s, m) => s + m.expenses, 0)

  const avgNet = months.length > 0 ? (totalIncome - totalExpenses + oneOffPayment) / months.length : 0
  // Burn rate: average monthly outflows minus inflows, when outflows are larger.
  // A one-off payment is left out, since it does not recur each month.
  const burnRate = avgNet < 0 ? -avgNet : 0
  // Runway: months the opening balance lasts at that burn
  const runwayMonths = burnRate > 0 ? Math.max(openingBalance, 0) / burnRate : null

  return { schedule, closingBalance: balance, lowestBalance, lowestMonth, totalIncome, totalExpenses, burnRate, runwayMonths }
}

export default function CashFlowCalculator() {
  const [opening, setOpening] = useState('5000')
  const [monthlyIncome, setMonthlyIncome] = useState('8000')
  const [monthlyExpenses, setMonthlyExpenses] = useState('7000')
  const [numMonths, setNumMonths] = useState('12')
  const [oneOff, setOneOff] = useState('0')
  const [oneOffMonth, setOneOffMonth] = useState('3')

  const o = parseFloat(opening.replace(/[£,\s]/g, '')) || 0
  const mi = parseFloat(monthlyIncome.replace(/[£,\s]/g, '')) || 0
  const me = parseFloat(monthlyExpenses.replace(/[£,\s]/g, '')) || 0
  const nm = clampMonths(numMonths)
  const op = Math.max(0, parseFloat(oneOff.replace(/[£,\s]/g, '')) || 0)
  const om = Math.min(nm, Math.max(1, parseInt(oneOffMonth) || 1))

  const months = Array(nm).fill(null).map((_, i) => ({ income: mi, expenses: i + 1 === om ? me + op : me }))
  const result = useMemo(() => calculate(o, months, op), [o, mi, me, nm, op, om])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Opening Balance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={opening} onChange={(e) => setOpening(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Opening Balance" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={monthlyIncome} onChange={(e) => setMonthlyIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Income" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Expenses</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={monthlyExpenses} onChange={(e) => setMonthlyExpenses(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Expenses" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Months</label><input type="number" min="1" max="24" value={numMonths} onChange={(e) => setNumMonths(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Months" /><p className="text-xs text-muted-foreground mt-1">{MIN_MONTHS} to {MAX_MONTHS}; showing {nm}</p></div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">One-off Payment (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={oneOff} onChange={(e) => setOneOff(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="One-off Payment (optional)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Paid in Month</label><input type="number" min="1" max={nm} value={oneOffMonth} onChange={(e) => setOneOffMonth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Paid in Month" />{op > 0 && <p className="text-xs text-muted-foreground mt-1">Added to month {om}&rsquo;s outflows</p>}</div>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className={`rounded-xl p-4 text-center ${result.closingBalance >= 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">Closing Balance</p><p className={`text-xl font-bold ${result.closingBalance >= 0 ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(result.closingBalance)}</p></div>
          <div className={`rounded-xl p-4 text-center ${result.lowestBalance >= 0 ? 'bg-muted/50' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">Lowest Balance</p><p className={`text-lg font-bold ${result.lowestBalance < 0 ? 'text-destructive' : ''}`}>{formatCurrency(result.lowestBalance)}</p><p className="text-xs text-muted-foreground">{result.lowestMonth === 0 ? 'Never below opening balance' : `Month ${result.lowestMonth}`}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Income</p><p className="text-lg font-bold">{formatCurrency(result.totalIncome)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Expenses</p><p className="text-lg font-bold">{formatCurrency(result.totalExpenses)}</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          {result.burnRate > 0 && result.runwayMonths !== null ? (
            <p>Burn rate <span className="font-medium text-foreground">{formatCurrency(result.burnRate)}</span> a month. Runway: <span className="font-medium text-foreground">{result.runwayMonths.toFixed(1)} months</span> before the opening balance is used up{op > 0 ? ', leaving out the one-off payment, which brings that date forward' : ''}.</p>
          ) : op > 0 ? (
            <p>No regular cash burn: monthly income covers monthly expenses. The one-off payment of <span className="font-medium text-foreground">{formatCurrency(op)}</span> falls in month {om}; check the lowest balance above.</p>
          ) : (
            <p>No cash burn: inflows cover outflows, so the balance does not fall over the period.</p>
          )}
        </div>
        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-background"><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Month</th><th className="text-right py-2 font-medium text-muted-foreground">In</th><th className="text-right py-2 font-medium text-muted-foreground">Out</th><th className="text-right py-2 font-medium text-muted-foreground">Net</th><th className="text-right py-2 font-medium text-muted-foreground">Balance</th></tr></thead>
            <tbody>
              <tr className="border-b border-border/50"><td className="py-1.5">Opening</td><td></td><td></td><td></td><td className="text-right tabular-nums font-medium">{formatCurrency(o)}</td></tr>
              {result.schedule.map(r => (
                <tr key={r.month} className="border-b border-border/50"><td className="py-1.5">{r.month}</td><td className="text-right tabular-nums text-green-600">{formatCurrency(r.income)}</td><td className="text-right tabular-nums text-destructive">{formatCurrency(r.expenses)}</td><td className={`text-right tabular-nums ${r.net >= 0 ? 'text-green-600' : 'text-destructive'}`}>{formatCurrency(r.net)}</td><td className={`text-right tabular-nums font-medium ${r.balance < 0 ? 'text-destructive' : ''}`}>{formatCurrency(r.balance)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
