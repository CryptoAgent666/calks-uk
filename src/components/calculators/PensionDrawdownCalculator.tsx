import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import ScottishToggle from '@/components/ScottishToggle'
import { incomeTaxFor, type TaxRegion } from '@/data/scottish-income-tax'

const LUMP_SUM_ALLOWANCE = 268_275 // cap on tax-free cash across all pensions
const MAX_MONTHS = 600 // project up to 50 years

function taxFreeLumpSum(pot: number) {
  return Math.min(pot * 0.25, LUMP_SUM_ALLOWANCE)
}

function calculate(pot: number, annualWithdrawal: number, growthRate: number, taxFreeLump: boolean, yearlyRise: number, otherIncome: number, region: TaxRegion) {
  const lumpSum = taxFreeLump ? taxFreeLumpSum(pot) : 0
  let remaining = pot - lumpSum
  const drawdownFund = remaining
  let monthlyWithdrawal = annualWithdrawal / 12 // goes up by yearlyRise after every 12 payments
  const monthlyGrowth = Math.pow(1 + growthRate / 100, 1 / 12) - 1 // a yearly rate, turned into its monthly equivalent
  // Growth on the starting fund covers every withdrawal, so the pot never falls
  const sustainable = yearlyRise === 0 && drawdownFund > 0 && drawdownFund * monthlyGrowth >= monthlyWithdrawal
  let months = 0
  const schedule: { year: number; withdrawal: number; growth: number; balance: number }[] = []
  let yearlyWithdrawal = 0
  let yearlyGrowth = 0

  while (remaining > 0 && months < MAX_MONTHS) {
    const growth = remaining * monthlyGrowth
    yearlyGrowth += growth
    remaining += growth
    const withdrawal = Math.min(monthlyWithdrawal, remaining)
    yearlyWithdrawal += withdrawal
    remaining -= withdrawal
    months++

    // Close the year at each 12th month, and also for the final part-year in
    // which the pot runs out, so the table adds up to the whole projection
    if (months % 12 === 0 || remaining <= 0) {
      schedule.push({ year: Math.ceil(months / 12), withdrawal: yearlyWithdrawal, growth: yearlyGrowth, balance: Math.max(remaining, 0) })
      yearlyWithdrawal = 0
      yearlyGrowth = 0
      monthlyWithdrawal *= 1 + yearlyRise / 100
    }
  }

  const runsOut = remaining <= 0
  // Once the lump sum is taken every payment is taxable; without it a quarter of each one is tax-free.
  const firstYear = schedule[0]?.withdrawal ?? 0
  const taxable = taxFreeLump ? firstYear : firstYear - taxFreeLumpSum(firstYear)
  const firstYearTax = incomeTaxFor(region, otherIncome + taxable) - incomeTaxFor(region, otherIncome)
  return { firstYear, firstYearTax, lumpSum, drawdownFund, runsOut, sustainable, lastingYears: Math.floor(months / 12), lastingMonths: months % 12, schedule }
}

export default function PensionDrawdownCalculator() {
  const [pot, setPot] = useState('300000')
  const [withdrawal, setWithdrawal] = useState('15000')
  const [growth, setGrowth] = useState('4.5')
  const [lump, setLump] = useState(true)
  const [rise, setRise] = useState('0')
  const [other, setOther] = useState('12,547.60') // the full new State Pension, 2026/27
  const [region, setRegion] = useState<TaxRegion>('ruk')

  const p = parseFloat(pot.replace(/[£,\s]/g, '')) || 0
  const w = parseFloat(withdrawal.replace(/[£,\s]/g, '')) || 0
  const g = Math.max(-100, Math.min(50, parseFloat(growth) || 0))
  const r = Math.min(20, Math.max(0, parseFloat(rise) || 0))
  const o = Math.max(0, parseFloat(other.replace(/[£,\s]/g, '')) || 0)
  const result = useMemo(() => calculate(p, w, g, lump, r, o, region), [p, w, g, lump, r, o, region])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Pension Pot</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={pot} onChange={(e) => setPot(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Pension Pot" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Annual Withdrawal (gross, before tax)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={withdrawal} onChange={(e) => setWithdrawal(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Withdrawal (gross, before tax)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Growth Rate (% a year, after charges)</label><input type="number" min="0" max="10" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Growth Rate (% a year, after charges)" />{growth.trim() === '' && <p className="text-xs text-muted-foreground mt-1" role="status">Blank counts as 0%</p>}{parseFloat(growth) > 50 && <p className="text-xs text-muted-foreground mt-1" role="status">Counted as 50%, the most this tool takes</p>}</div>
        <div><label className="block text-sm font-medium mb-2">Raise Withdrawal Each Year (%)</label><input type="number" min="0" max="20" step="0.5" value={rise} onChange={(e) => setRise(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Raise Withdrawal Each Year (%)" />{parseFloat(rise) > 20 && <p className="text-xs text-muted-foreground mt-1" role="status">Counted as 20%, the most this tool takes</p>}</div>
        <div><label className="block text-sm font-medium mb-2">Other Taxable Income (a year)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={other} onChange={(e) => setOther(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Other Taxable Income (a year)" /></div><p className="text-xs text-muted-foreground mt-1">Set to the full new State Pension. Enter 0 if you have none yet</p></div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={lump} onChange={(e) => setLump(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Take 25% tax-free lump sum ({formatCurrency(taxFreeLumpSum(p))}{p * 0.25 > LUMP_SUM_ALLOWANCE ? ', capped at the £268,275 Lump Sum Allowance' : ''})</span></label>
      <ScottishToggle region={region} onChange={setRegion} />

      {p > 0 && w > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Your Pot Will Last</p>
            <p className="text-3xl font-bold text-primary mt-1">
              {result.runsOut
                ? `${result.lastingYears} years${result.lastingMonths > 0 ? ` ${result.lastingMonths} month${result.lastingMonths === 1 ? '' : 's'}` : ''}`
                : result.sustainable ? 'Does not run out' : `${MAX_MONTHS / 12}+ years`}
            </p>
            {!result.runsOut && (
              <p className="text-sm text-muted-foreground mt-1">
                {result.sustainable
                  ? 'Growth covers your withdrawals, so the pot is not drawn down'
                  : `Still ${formatCurrency(result.schedule[result.schedule.length - 1]?.balance ?? 0)} left after ${MAX_MONTHS / 12} years`}
              </p>
            )}
            {lump && <p className="text-sm text-muted-foreground mt-1">After {formatCurrency(result.lumpSum)} tax-free lump sum</p>}
          </div>
          {other.trim() === '' ? <p className="text-sm text-muted-foreground" role="status">Enter your other taxable income to see the tax on the withdrawals. Type 0 if you have none.</p> : <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Income Tax, First Year</p><p className="text-lg font-bold">{formatCurrency(result.firstYearTax)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Withdrawals After Tax, First Year</p><p className="text-lg font-bold">{formatCurrency(result.firstYear - result.firstYearTax)}</p></div>
          </div>}
          {result.schedule.length > 0 && (
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background"><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Year</th><th className="text-right py-2 font-medium text-muted-foreground">Withdrawn</th><th className="text-right py-2 font-medium text-muted-foreground">Growth</th><th className="text-right py-2 font-medium text-muted-foreground">Balance</th></tr></thead>
                <tbody>{result.schedule.map(r => (
                  <tr key={r.year} className="border-b border-border/50"><td className="py-1.5">{r.year}</td><td className="text-right tabular-nums text-destructive">{formatCurrency(r.withdrawal)}</td><td className="text-right tabular-nums text-green-600">{formatCurrency(r.growth)}</td><td className="text-right tabular-nums font-medium">{formatCurrency(r.balance)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-muted-foreground">Withdrawals are gross. The tax is what the withdrawals add on top of your other income at 2026/27 rates{lump ? '' : ', with a quarter of each payment tax-free'}. The first payment often has more taken off under an emergency tax code, which you can claim back. Growth is taken after charges.</p>
        </div>
      )}
    </div>
  )
}
