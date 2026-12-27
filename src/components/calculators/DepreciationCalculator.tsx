import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type Method = 'straight' | 'reducing'

// ownRate: a reducing-balance percentage typed by the reader. The residual value is then not used.
// A life such as 2.5 years runs for two full years and a part-year row.
function calculate(cost: number, salvage: number, years: number, method: Method, ownRate = 0) {
  if (years < 1 || cost <= 0 || ownRate >= 100) return null
  const useOwnRate = method === 'reducing' && ownRate > 0
  if (!useOwnRate && (salvage < 0 || salvage >= cost)) return null
  const schedule: { year: number; depreciation: number; bookValue: number; part?: boolean }[] = []
  const whole = Math.floor(years)
  const part = years - whole

  if (method === 'straight') {
    const annual = (cost - salvage) / years
    let bv = cost
    for (let y = 1; y <= whole; y++) {
      bv -= annual
      schedule.push({ year: y, depreciation: annual, bookValue: Math.max(bv, salvage) })
    }
    if (part > 0) schedule.push({ year: whole + 1, depreciation: annual * part, bookValue: salvage, part: true })
    return { annualDepreciation: annual, schedule, method }
  }

  // Reducing balance: the rate that lands on the residual. A fixed percentage never reaches exactly £0,
  // so a nil residual has no usable rate (it would mean writing off 100% in year 1).
  if (!useOwnRate && salvage <= 0) return null
  const rate = useOwnRate ? ownRate / 100 : 1 - Math.pow(salvage / cost, 1 / years)
  let bv = cost
  for (let y = 1; y <= whole; y++) {
    const dep = bv * rate
    bv -= dep
    schedule.push({ year: y, depreciation: dep, bookValue: useOwnRate ? bv : Math.max(bv, salvage) })
  }
  if (part > 0) {
    const dep = useOwnRate ? bv * rate * part : bv - salvage
    schedule.push({ year: whole + 1, depreciation: dep, bookValue: bv - dep, part: true })
  }
  return { rate: rate * 100, schedule, method }
}

export default function DepreciationCalculator() {
  const [cost, setCost] = useState('10000')
  const [salvage, setSalvage] = useState('1000')
  const [years, setYears] = useState('5')
  const [method, setMethod] = useState<Method>('straight')
  const [ownRate, setOwnRate] = useState('')

  const c = parseFloat(cost.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(salvage.replace(/[£,\s]/g, '')) || 0
  const life = parseFloat(years) || 0
  const badLife = years.trim() !== '' && (life < 1 || life > 100) // each year is a pass of the loop, so a huge number would freeze the page
  const y = badLife ? 0 : life
  const r = method === 'reducing' ? parseFloat(ownRate.replace(/[%,\s]/g, '')) || 0 : 0
  const result = useMemo(() => calculate(c, s, y, method, r), [c, s, y, method, r])
  const needsResidual = method === 'reducing' && c > 0 && s <= 0 && r <= 0
  const residualTooHigh = c > 0 && s >= c && r <= 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {([{v:'straight' as Method,l:'Straight Line'},{v:'reducing' as Method,l:'Reducing Balance'}]).map(o => (
          <button aria-pressed={method === o.v} key={o.v} onClick={() => setMethod(o.v)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${method === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Asset Cost</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Asset Cost" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Residual Value</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salvage} onChange={(e) => setSalvage(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Residual Value" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Useful Life (years)</label><input type="number" min="1" max="100" step="any" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Useful Life (years)" /></div>
      </div>

      {method === 'reducing' && (
        <div>
          <label className="block text-sm font-medium mb-2">Rate per Year, % (optional)</label>
          <input type="text" inputMode="decimal" value={ownRate} onChange={(e) => setOwnRate(e.target.value)} placeholder="25" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Rate per Year, % (optional)" />
          <p className="text-xs text-muted-foreground mt-1">Leave blank to get the rate that reaches your residual value. If your accounting policy sets the rate, enter it and the residual value is ignored.</p>
        </div>
      )}

      {badLife && <p className="text-sm text-destructive" role="alert">Enter a useful life between 1 and 100 years.</p>}
      {residualTooHigh && <p className="text-sm text-destructive" role="alert">The residual value must be lower than the cost.</p>}
      {r >= 100 && <p className="text-sm text-destructive" role="alert">Enter a rate below 100%.</p>}

      {needsResidual && (
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>Reducing balance takes a fixed percentage of the book value each year, so it never reaches exactly £0. Enter a residual value above £0 to get the rate, or use straight line for a nil residual.</p>
        </div>
      )}
      {result && result.schedule.length > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-xl bg-primary/10 p-4 text-center">
            {result.method === 'straight' && 'annualDepreciation' in result && <><p className="text-sm text-muted-foreground">Annual Depreciation</p><p className="text-2xl font-bold text-primary">{formatCurrency(result.annualDepreciation)}</p></>}
            {result.method === 'reducing' && 'rate' in result && <><p className="text-sm text-muted-foreground">Depreciation Rate</p><p className="text-2xl font-bold text-primary">{result.rate.toFixed(2)}% per year</p></>}
          </div>
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Year</th><th className="text-right py-2 font-medium text-muted-foreground">Depreciation</th><th className="text-right py-2 font-medium text-muted-foreground">Book Value</th></tr></thead>
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">0</td><td className="text-right">—</td><td className="text-right tabular-nums font-medium">{formatCurrency(c)}</td></tr>
              {result.schedule.map(r => (
                <tr key={r.year} className="border-b border-border/50"><td className="py-2">{r.year}{r.part ? ' (part year)' : ''}</td><td className="text-right tabular-nums text-destructive">{formatCurrency(r.depreciation)}</td><td className="text-right tabular-nums font-medium">{formatCurrency(r.bookValue)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
