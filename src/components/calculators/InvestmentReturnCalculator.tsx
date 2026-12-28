import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent, yearsInput } from '@/utils'

function calculate(initial: number, monthly: number, years: number, returnRate: number, inflationRate: number) {
  // A yearly rate: 7% turns £100 into £107 after 12 months. Payments go in at the end of each month
  const monthlyReturn = Math.pow(1 + returnRate / 100, 1 / 12) - 1
  const months = years * 12

  let nominal = initial
  let totalContributions = initial
  let realContributions = initial

  for (let m = 1; m <= months; m++) {
    nominal = nominal * (1 + monthlyReturn) + monthly
    totalContributions += monthly
    realContributions += monthly / Math.pow(1 + inflationRate / 100, m / 12)
  }

  // Real value = purchasing power of the final nominal pot in today's money: nominal / (1 + i)^years.
  // Each monthly payment is converted the same way, from the month it is made, so the real gain compares like with like.
  const real = nominal / Math.pow(1 + inflationRate / 100, years)
  const nominalGain = nominal - totalContributions
  const realGain = real - realContributions
  const totalReturn = totalContributions > 0 ? ((nominal - totalContributions) / totalContributions) * 100 : 0
  // Inflation-adjusted (real) return a year: 7% with 3% inflation gives 3.88%
  const realReturnRate = ((1 + returnRate / 100) / (1 + inflationRate / 100) - 1) * 100

  return { nominal, real, totalContributions, nominalGain, realGain, totalReturn, realReturnRate }
}

export default function InvestmentReturnCalculator() {
  const [initial, setInitial] = useState('10000')
  const [monthly, setMonthly] = useState('300')
  const [years, setYears] = useState('10')
  const [returnRate, setReturnRate] = useState('7')
  const [inflation, setInflation] = useState('3')

  const i = parseFloat(initial.replace(/[£,\s]/g, '')) || 0
  const m = parseFloat(monthly.replace(/[£,\s]/g, '')) || 0
  const y = Math.max(0, Math.min(70, yearsInput(years) || 0))
  const r = Math.max(-50, Math.min(50, parseFloat(returnRate) || 0))
  const inf = Math.max(-50, Math.min(50, parseFloat(inflation) || 0))
  const noReturn = returnRate.trim() === '' || inflation.trim() === ''
  const result = useMemo(() => calculate(i, m, y, r, inf), [i, m, y, r, inf])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Initial Investment</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={initial} onChange={(e) => setInitial(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Initial Investment" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Monthly Contribution</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Monthly Contribution" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Years</label><input type="number" min="1" max="50" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years" /></div>
        <div><label className="block text-sm font-medium mb-2">Expected Return (%)</label><input type="number" min="0" max="20" step="0.5" value={returnRate} onChange={(e) => setReturnRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Expected Return (%)" /><p className="text-xs text-muted-foreground mt-1">A year, after charges</p></div>
        <div><label className="block text-sm font-medium mb-2">Inflation (%)</label><input type="number" min="0" max="10" step="0.5" value={inflation} onChange={(e) => setInflation(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Inflation (%)" /></div>
      </div>

      {noReturn && <p className="text-sm text-muted-foreground" role="status">Enter an expected return and an inflation rate to see the result. Either can be 0.</p>}
      {!noReturn && y > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-primary/10 p-5 text-center"><p className="text-sm text-muted-foreground">Nominal Value</p><p className="text-2xl font-bold text-primary mt-1">{formatCurrency(result.nominal)}</p><p className="text-xs text-muted-foreground">Growth: {formatCurrency(result.nominalGain)}</p></div>
            <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-5 text-center"><p className="text-sm text-muted-foreground">Real Value (after inflation)</p><p className="text-2xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.real)}</p><p className="text-xs text-muted-foreground">Real growth: {formatCurrency(result.realGain)}</p><p className="text-xs text-muted-foreground mt-1">Pot and contributions are both in today's money. The monthly payment stays the same and does not rise with inflation.</p></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Total Invested</p><p className="text-lg font-bold">{formatCurrency(result.totalContributions)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Total Return</p><p className="text-lg font-bold">{formatPercent(result.totalReturn)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Real return a year</p><p className="text-lg font-bold">{formatPercent(result.realReturnRate)}</p><p className="text-xs text-muted-foreground">inflation-adjusted rate</p></div>
          </div>
        </div>
      )}
    </div>
  )
}
