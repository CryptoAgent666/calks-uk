import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const MIN_MONTHS = 1
const MAX_MONTHS = 24

function clampMonths(value: string) {
  const parsed = parseInt(value)
  return Number.isNaN(parsed) ? 12 : Math.min(MAX_MONTHS, Math.max(MIN_MONTHS, parsed))
}

// How often the extra payment falls: once, or every so many months (a quarterly VAT bill is every 3)
const REPEATS = [
  { value: '0', label: 'Once' },
  { value: '3', label: 'Every 3 months' },
  { value: '6', label: 'Every 6 months' },
  { value: '12', label: 'Every 12 months' },
]

function calculate(openingBalance: number, months: { income: number; expenses: number }[], monthlyBurn: number) {
  let balance = openingBalance
  const schedule: { month: number; income: number; expenses: number; net: number; balance: number }[] = []
  let lowestBalance = openingBalance
  let lowestMonth = 0
  let firstNegative = 0

  months.forEach((m, i) => {
    const net = m.income - m.expenses
    balance += net
    if (balance < lowestBalance) { lowestBalance = balance; lowestMonth = i + 1 }
    if (balance < 0 && firstNegative === 0) firstNegative = i + 1
    schedule.push({ month: i + 1, income: m.income, expenses: m.expenses, net, balance })
  })

  const totalIncome = months.reduce((s, m) => s + m.income, 0)
  const totalExpenses = months.reduce((s, m) => s + m.expenses, 0)

  // Burn rate: average monthly outflows minus inflows, when outflows are larger. A payment made
  // once is left out, since it does not recur; a repeating one counts at its monthly average.
  const burnRate = Math.max(0, monthlyBurn)
  // Runway: months the opening balance lasts at that burn
  const runwayMonths = burnRate > 0 ? Math.max(openingBalance, 0) / burnRate : null

  return { schedule, closingBalance: balance, lowestBalance, lowestMonth, firstNegative, totalIncome, totalExpenses, burnRate, runwayMonths }
}

export default function CashFlowCalculator() {
  const [opening, setOpening] = useState('5000')
  const [monthlyIncome, setMonthlyIncome] = useState('8000')
  const [monthlyExpenses, setMonthlyExpenses] = useState('7000')
  const [numMonths, setNumMonths] = useState('12')
  const [oneOff, setOneOff] = useState('0')
  const [oneOffMonth, setOneOffMonth] = useState('3')
  const [repeat, setRepeat] = useState('0')
  const [firstIncome, setFirstIncome] = useState('1')

  const o = parseFloat(opening.replace(/[£,\s]/g, '')) || 0
  const mi = Math.max(0, parseFloat(monthlyIncome.replace(/[£,\s]/g, '')) || 0)
  const me = Math.max(0, parseFloat(monthlyExpenses.replace(/[£,\s]/g, '')) || 0)
  const nm = clampMonths(numMonths)
  const op = Math.max(0, parseFloat(oneOff.replace(/[£,\s]/g, '')) || 0)
  // Not capped at the last month shown, like the first income below: a payment due after the forecast is not in it
  const om = Math.max(1, parseInt(oneOffMonth) || 1)

  // Month the first customer money arrives: 1 for a running business, later for a new one that waits to be paid
  // It is not capped at the last month shown: income that starts after the forecast is not in it
  const fi = Math.max(1, parseInt(firstIncome) || 1)
  const startsLate = fi > 1 && mi > 0

  const every = parseInt(repeat)

  const isDue = (month: number) => month === om || (every > 0 && month > om && (month - om) % every === 0)
  const months = Array(nm).fill(null).map((_, i) => ({ income: i + 1 >= fi ? mi : 0, expenses: isDue(i + 1) ? me + op : me }))
  const monthlyBurn = me + (every > 0 ? op / every : 0) - mi
  const result = useMemo(() => calculate(o, months, monthlyBurn), [o, mi, me, nm, op, om, every, fi])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Opening Balance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={opening} onChange={(e) => setOpening(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Opening Balance" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={monthlyIncome} onChange={(e) => setMonthlyIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Income" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Expenses</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={monthlyExpenses} onChange={(e) => setMonthlyExpenses(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Expenses" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Months</label><input type="number" min="1" max="24" value={numMonths} onChange={(e) => setNumMonths(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Months" /><p className="text-xs text-muted-foreground mt-1">{MIN_MONTHS} to {MAX_MONTHS}; showing {nm}</p></div>
      </div>
      <div><label htmlFor="cf-first-income" className="block text-sm font-medium mb-2">First Income in Month</label><input id="cf-first-income" type="number" min="1" max={MAX_MONTHS} value={firstIncome} onChange={(e) => setFirstIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /><p className="text-xs text-muted-foreground mt-1">{startsLate ? `No income before month ${fi}${fi > nm ? ', so none in this forecast' : ''}` : 'Leave at 1 if customers already pay you every month. A new business on 60-day terms may wait until month 3 or later'}</p></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Extra Payment (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={oneOff} onChange={(e) => setOneOff(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Extra Payment (optional)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">First Paid in Month</label><input type="number" min="1" max={MAX_MONTHS} value={oneOffMonth} onChange={(e) => setOneOffMonth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="First Paid in Month" />{op > 0 && <p className="text-xs text-muted-foreground mt-1">{om > nm ? `Month ${om} is not in this forecast` : `Added to month ${om}’s outflows`}</p>}</div>
        <div className="col-span-2"><label className="block text-sm font-medium mb-2">Extra Payment Falls</label><select value={repeat} onChange={(e) => setRepeat(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Extra Payment Falls">{REPEATS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select><p className="text-xs text-muted-foreground mt-1">A quarterly VAT bill falls every 3 months</p></div>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className={`rounded-xl p-4 text-center ${result.closingBalance >= 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">Closing Balance</p><p className={`text-xl font-bold ${result.closingBalance >= 0 ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(result.closingBalance)}</p></div>
          <div className={`rounded-xl p-4 text-center ${result.lowestBalance >= 0 ? 'bg-muted/50' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">Lowest Balance</p><p className={`text-lg font-bold ${result.lowestBalance < 0 ? 'text-destructive' : ''}`}>{formatCurrency(result.lowestBalance)}</p><p className="text-xs text-muted-foreground">{result.lowestMonth === 0 ? 'Never below opening balance' : `Month ${result.lowestMonth}`}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Income</p><p className="text-lg font-bold">{formatCurrency(result.totalIncome)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Expenses</p><p className="text-lg font-bold">{formatCurrency(result.totalExpenses)}</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          {result.burnRate > 0 && startsLate ? (
            <p>Burn rate <span className="font-medium text-foreground">{formatCurrency(result.burnRate)}</span> a month once income starts in month {fi}. Before that, all your expenses come out of the balance.</p>
          ) : result.burnRate > 0 && o <= 0 ? (
            <p>Burn rate <span className="font-medium text-foreground">{formatCurrency(result.burnRate)}</span> a month, with no opening balance to pay it from.</p>
          ) : result.burnRate > 0 && result.runwayMonths !== null ? (
            <p>Burn rate <span className="font-medium text-foreground">{formatCurrency(result.burnRate)}</span> a month. Runway: <span className="font-medium text-foreground">{result.runwayMonths.toFixed(1)} months</span> before the opening balance is used up{op > 0 && every === 0 ? ', leaving out the extra payment, which brings that date forward' : op > 0 ? ', with the extra payment spread evenly' : ''}.</p>
          ) : op > 0 || startsLate ? (
            <p>No regular cash burn: monthly income covers monthly expenses{startsLate ? ` once it starts in month ${fi}` : ''}.{op > 0 && <> The extra payment of <span className="font-medium text-foreground">{formatCurrency(op)}</span> first falls in month {om}.</>} Check the lowest balance above.</p>
          ) : (
            <p>No cash burn: inflows cover outflows, so the balance does not fall over the period.</p>
          )}
          {o >= 0 && result.firstNegative > 0 && <p className="mt-1 font-medium text-foreground">On these figures the account goes below zero in month {result.firstNegative}. The shortfall reaches {formatCurrency(-result.lowestBalance)} in month {result.lowestMonth}.</p>}
          {o < 0 && <p className="mt-1 font-medium text-foreground">The account starts {formatCurrency(-o)} overdrawn.{result.lowestBalance < o ? ` The shortfall reaches ${formatCurrency(-result.lowestBalance)} in month ${result.lowestMonth}.` : ''}</p>}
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
