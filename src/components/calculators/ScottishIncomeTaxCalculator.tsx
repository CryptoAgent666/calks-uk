import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import { SCOTTISH_BANDS, type ScottishYear } from '@/data/scottish-income-tax'
import { employeeNI } from '@/data/uk-paye'

const PERSONAL_ALLOWANCE = 12_570
const PA_TAPER_START = 100_000

function calculate(gross: number, year: ScottishYear) {
  let pa = PERSONAL_ALLOWANCE
  if (gross > PA_TAPER_START) {
    pa = Math.max(0, PERSONAL_ALLOWANCE - Math.floor((gross - PA_TAPER_START) / 2))
  }

  let totalTax = 0
  const breakdown: { name: string; taxable: number; tax: number }[] = []
  breakdown.push({ name: 'Personal Allowance (0%)', taxable: Math.min(gross, pa), tax: 0 })

  const taxableIncome = Math.max(0, gross - pa)
  let from = 0
  for (const band of SCOTTISH_BANDS[year]) {
    const taxable = Math.max(0, Math.min(taxableIncome, band.to) - from)
    const tax = taxable * band.rate
    totalTax += tax
    breakdown.push({ name: `${band.name} Rate (${Math.round(band.rate * 100)}%)`, taxable, tax })
    from = band.to
  }

  return {
    totalTax, netIncome: gross - totalTax,
    effectiveRate: gross > 0 ? (totalTax / gross) * 100 : 0,
    breakdown,
  }
}

export default function ScottishIncomeTaxCalculator() {
  // Opens on the worked example (£50,000), so a result shows at once.
  const [income, setIncome] = useState('50,000')
  const [year, setYear] = useState<ScottishYear>('2026/27')
  const gross = parseFloat(income.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(gross, year), [gross, year])
  const ni = employeeNI(gross, 'annual')
  const saving2027 = useMemo(() => calculate(gross, '2026/27').totalTax - calculate(gross, '2027/28').totalTax, [gross])

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="scot-income" className="block text-sm font-medium mb-2">Annual Gross Income</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
          <input id="scot-income" type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="50,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Gross Income" />
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {[25_000, 35_000, 50_000, 75_000, 100_000, 150_000].map((a) => (
            <button key={a} onClick={() => setIncome(a.toLocaleString('en-GB'))} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">£{a / 1000}K</button>
          ))}
        </div>
      </div>

      <div>
        <p className="block text-sm font-medium mb-2">Tax year</p>
        <div className="grid grid-cols-2 gap-2">
          {(['2026/27', '2027/28'] as const).map((y) => (
            <button key={y} onClick={() => setYear(y)} aria-pressed={year === y} className={`px-3 py-3 rounded-xl text-sm font-medium border ${year === y ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>{y}{y === '2027/28' ? ' (proposed)' : ''}</button>
          ))}
        </div>
      </div>

      {gross > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-xs text-muted-foreground">Scottish Income Tax</p>
              <p className="text-lg font-bold text-destructive">{formatCurrency(result.totalTax)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-xs text-muted-foreground">Left After Income Tax</p>
              <p className="text-lg font-bold text-primary">{formatCurrency(result.netIncome)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-xs text-muted-foreground">Effective Rate</p>
              <p className="text-lg font-bold">{formatPercent(result.effectiveRate)}</p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-xs text-muted-foreground">Left a Month, After Income Tax</p>
              <p className="text-lg font-bold text-primary">{formatCurrency(result.netIncome / 12)}</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            If this is a salary, employee National Insurance takes another {formatCurrency(ni)} at 2026/27 rates, which leaves a take-home of {formatCurrency(result.netIncome - ni)} a year or {formatCurrency((result.netIncome - ni) / 12)} a month. That is for one job, under State Pension age, before pension contributions and student loans.
          </p>
          <div>
            <h3 className="text-sm font-semibold mb-3">Tax Band Breakdown</h3>
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Band</th><th className="text-right py-2 font-medium text-muted-foreground">Taxable</th><th className="text-right py-2 font-medium text-muted-foreground">Tax</th></tr></thead>
              <tbody>
                {result.breakdown.map((b) => (
                  <tr key={b.name} className="border-b border-border/50">
                    <td className="py-2.5">{b.name}</td>
                    <td className="text-right py-2.5 tabular-nums">{formatCurrency(b.taxable)}</td>
                    <td className="text-right py-2.5 tabular-nums font-medium">{formatCurrency(b.tax)}</td>
                  </tr>
                ))}
                <tr className="font-semibold"><td className="py-2.5">Total</td><td className="text-right py-2.5 tabular-nums">{formatCurrency(gross)}</td><td className="text-right py-2.5 tabular-nums text-destructive">{formatCurrency(result.totalTax)}</td></tr>
              </tbody>
            </table></div>
          </div>
          <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            {saving2027 >= 0.005
              ? `Under the bands proposed for 2027/28 the tax on this income is ${formatCurrency(saving2027)} lower than in 2026/27. `
              : 'The bands proposed for 2027/28 make no difference to the tax on this income. '}
            They come from the Scottish Budget of 3 December 2026 and still need a vote in the Scottish Parliament. The figures here are for pay, pensions and self-employment; from 6 April 2027 rental income is due to have its own rates, which the <a href="/calculator/landlord-tax-calculator/" className="text-primary underline">landlord tax calculator</a> covers.
          </p>
        </div>
      )}
    </div>
  )
}
