import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import { MORTGAGE_AVG, ratePct } from '@/data/mortgage-rates'

// The bands lenders usually price in
const BANDS = [95, 90, 85, 80, 75, 60]

function calculate(propertyValue: number, mortgageAmount: number) {
  const equity = propertyValue - mortgageAmount
  const ltv = propertyValue > 0 ? (mortgageAmount / propertyValue) * 100 : 0
  const equityPct = 100 - ltv

  // Compare in pounds: 240,000 / 0.8 of the value must not fall out of its band on a rounding error
  const fits = (band: number) => mortgageAmount <= (propertyValue * band) / 100 + 0.005
  const band = [...BANDS].reverse().find(fits)
  const deposits = BANDS.map((b) => ({ band: b, deposit: propertyValue * (1 - b / 100), extra: Math.max(0, mortgageAmount - (propertyValue * b) / 100), reached: fits(b) }))

  return { ltv, equity, equityPct, band, deposits }
}

export default function LTVCalculator() {
  const [value, setValue] = useState('275,000')
  const [mortgage, setMortgage] = useState('240,000')

  const v = parseFloat(value.replace(/[£,\s]/g, '')) || 0
  const m = parseFloat(mortgage.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(v, m), [v, m])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Property Value</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder="300,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Property Value" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Mortgage Amount</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={mortgage} onChange={(e) => setMortgage(e.target.value)} placeholder="240,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Mortgage Amount" /></div></div>
      </div>

      {v > 0 && m > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Loan-to-Value Ratio</p>
            <p className="text-4xl font-bold text-primary mt-1">{formatPercent(result.ltv)}</p>
            <p className="text-sm text-muted-foreground mt-1">{result.band ? `In the ${result.band}% band` : result.ltv > 100 ? 'Negative equity: the mortgage is more than the home is worth' : 'Above 95%: very few lenders go this high'}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Equity</p><p className="text-xl font-bold text-green-700 dark:text-green-400">{formatCurrency(result.equity)}</p><p className="text-xs text-muted-foreground">{formatPercent(result.equityPct)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Mortgage</p><p className="text-xl font-bold">{formatCurrency(m)}</p><p className="text-xs text-muted-foreground">{formatPercent(result.ltv)}</p></div>
          </div>
          <div className="w-full bg-muted rounded-full h-4 overflow-hidden">
            <div className="bg-primary h-4 rounded-full transition-all" style={{ width: `${Math.min(result.ltv, 100)}%` }} />
          </div>
          <div className="relative h-4 text-xs text-muted-foreground" aria-hidden="true">
            <span className="absolute left-0">0%</span>
            {[60, 75, 90].map((n) => <span key={n} className="absolute -translate-x-1/2" style={{ left: `${n}%` }}>{n}%</span>)}
          </div>
          <div>
            <p className="text-sm font-medium mb-2">Deposit or equity needed for each band</p>
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border text-left"><th className="py-2 font-medium">LTV up to</th><th className="py-2 font-medium text-right">Deposit</th><th className="py-2 font-medium text-right">You need</th></tr></thead>
              <tbody>
                {result.deposits.map((d) => (
                  <tr key={d.band} className={`border-b border-border ${d.band === result.band ? 'font-semibold' : ''}`}><td className="py-2">{d.band}%</td><td className="py-2 text-right tabular-nums">{formatCurrency(d.deposit)}</td><td className="py-2 text-right tabular-nums">{d.reached ? 'reached' : `${formatCurrency(d.extra)} more`}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-muted-foreground mt-2">Average two-year fix {MORTGAGE_AVG.asOf} (Moneyfacts): {ratePct(MORTGAGE_AVG.ltv[95].two)} at 95% LTV, {ratePct(MORTGAGE_AVG.ltv[90].two)} at 90% and {ratePct(MORTGAGE_AVG.ltv[60].two)} at 60%.</p>
          </div>
        </div>
      )}
    </div>
  )
}
