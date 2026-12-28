import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Compounding periods per year. Contributions are always monthly, so interest
// is applied each month at the rate equivalent to the chosen frequency:
// (1 + r/n)^(n/12) − 1. With no contributions this reproduces P(1 + r/n)^(nt)
// exactly at each year end. Contributions are added at the end of each month,
// after that month's interest. Part years are rounded to the nearest month.
const COMPOUNDING: { value: number; label: string }[] = [
  { value: 365, label: 'Daily' },
  { value: 12, label: 'Monthly' },
  { value: 4, label: 'Quarterly' },
  { value: 1, label: 'Annually (use this for an AER)' },
]

function calculate(principal: number, monthlyDeposit: number, annualRate: number, years: number, periodsPerYear = 12) {
  const n = periodsPerYear > 0 ? periodsPerYear : 12
  const monthlyRate = Math.pow(1 + annualRate / 100 / n, n / 12) - 1
  const months = Math.round(years * 12)
  let balance = principal
  let totalDeposits = principal

  const data: { year: number; balance: number; deposits: number; interest: number }[] = []

  for (let m = 1; m <= months; m++) {
    balance = balance * (1 + monthlyRate) + monthlyDeposit
    totalDeposits += monthlyDeposit

    if (m % 12 === 0 || m === months) {
      data.push({
        year: Math.round((m / 12) * 100) / 100,
        balance,
        deposits: totalDeposits,
        interest: balance - totalDeposits,
      })
    }
  }

  return {
    months,
    finalBalance: balance,
    totalDeposits,
    totalInterest: balance - totalDeposits,
    yearlyData: data,
  }
}

export default function CompoundInterestCalculator() {
  const [principal, setPrincipal] = useState('10000')
  const [monthly, setMonthly] = useState('200')
  const [rate, setRate] = useState('5')
  const [years, setYears] = useState('10')
  const [frequency, setFrequency] = useState('12')
  const [inflation, setInflation] = useState('')

  // Negative entries are treated as 0; the term is capped at 100 years.
  const p = Math.max(0, parseFloat(principal.replace(/[£,\s]/g, '')) || 0)
  const m = Math.max(0, parseFloat(monthly.replace(/[£,\s]/g, '')) || 0)
  const r = Math.min(100, Math.max(0, parseFloat(rate) || 0))
  const y = Math.min(100, Math.max(0, parseFloat(years) || 0))
  const n = parseInt(frequency) || 12

  const result = useMemo(() => calculate(p, m, r, y, n), [p, m, r, y, n])
  const termYears = Math.round((result.months / 12) * 100) / 100
  // A blank box is not a 0: ask for it
  const missing = rate.trim() === '' || years.trim() === ''
  // Value of the final balance at today's prices, if prices rise by the same rate every year
  const inf = Math.min(100, Math.max(0, parseFloat(inflation) || 0))
  const realBalance = result.finalBalance / Math.pow(1 + inf / 100, result.months / 12)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Initial Deposit</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={principal} onChange={(e) => setPrincipal(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Initial Deposit" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Monthly Contribution</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Contribution" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Annual Interest Rate (%)</label>
          <input type="number" min="0" max="50" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Interest Rate (%)" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Time Period (years)</label>
          <input type="number" min="0" max="100" step="any" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Time Period (years)" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Compounding</label>
          <select value={frequency} onChange={(e) => setFrequency(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Compounding frequency">
            {COMPOUNDING.map((c) => <option key={c.value} value={String(c.value)}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="ci-inflation" className="block text-sm font-medium mb-2">Inflation (% a year, optional)</label>
          <input id="ci-inflation" type="number" min="0" max="50" step="0.1" value={inflation} onChange={(e) => setInflation(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Savings accounts quote an AER. If your rate is an AER, choose Annually: AER already includes the effect of compounding. Use the other settings with a gross rate. Monthly contributions are added at the end of each month. Part years are allowed and are rounded to the nearest month.</p>

      {missing && <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">Enter an interest rate and a number of years to see the result.</p>}

      {!missing && result.months > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Final Balance after {termYears} {termYears === 1 ? 'year' : 'years'}</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.finalBalance)}</p>
            {inf > 0 && <p className="text-sm text-muted-foreground mt-1">Buys what {formatCurrency(realBalance)} buys today, if prices rise by {inf}% a year</p>}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">Total Deposits</p>
              <p className="text-lg font-bold">{formatCurrency(result.totalDeposits)}</p>
            </div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center">
              <p className="text-xs text-muted-foreground">Interest Earned</p>
              <p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.totalInterest)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">Growth</p>
              <p className="text-lg font-bold">{result.totalDeposits > 0 ? ((result.totalInterest / result.totalDeposits) * 100).toFixed(1) : 0}%</p>
            </div>
          </div>

          {/* Year by year table */}
          {result.yearlyData.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 font-medium text-muted-foreground">Year</th>
                    <th className="text-right py-2 font-medium text-muted-foreground">Deposits</th>
                    <th className="text-right py-2 font-medium text-muted-foreground">Interest</th>
                    <th className="text-right py-2 font-medium text-muted-foreground">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {result.yearlyData.map((row) => (
                    <tr key={row.year} className="border-b border-border/50">
                      <td className="py-2">{row.year}</td>
                      <td className="text-right py-2 tabular-nums">{formatCurrency(row.deposits)}</td>
                      <td className="text-right py-2 tabular-nums text-green-600">{formatCurrency(row.interest)}</td>
                      <td className="text-right py-2 tabular-nums font-medium">{formatCurrency(row.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
