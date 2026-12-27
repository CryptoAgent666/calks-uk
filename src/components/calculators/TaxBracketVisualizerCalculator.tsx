import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent, ukPersonalAllowance, UK_BASIC_BAND, UK_ADDITIONAL_THRESHOLD } from '@/utils'
import { SCOTTISH_BANDS, type TaxRegion } from '@/data/scottish-income-tax'
import ScottishToggle from '@/components/ScottishToggle'

const SCOTTISH_COLORS = ['bg-cyan-700', 'bg-blue-700', 'bg-indigo-700', 'bg-orange-700', 'bg-pink-700', 'bg-red-700']

// Upper limits in TAXABLE income (after the Personal Allowance)
const BANDS: Record<TaxRegion, { name: string; rate: number; to: number; color: string }[]> = {
  ruk: [
    { name: 'Basic Rate (20%)', rate: 20, to: UK_BASIC_BAND, color: 'bg-blue-700' },
    { name: 'Higher Rate (40%)', rate: 40, to: UK_ADDITIONAL_THRESHOLD, color: 'bg-orange-700' },
    { name: 'Additional Rate (45%)', rate: 45, to: Infinity, color: 'bg-red-700' },
  ],
  scotland: SCOTTISH_BANDS['2026/27'].map((b, i) => {
    const rate = Math.round(b.rate * 100)
    return { name: `${b.name} Rate (${rate}%)`, rate, to: b.to, color: SCOTTISH_COLORS[i] }
  }),
}

function calculate(income: number, region: TaxRegion = 'ruk') {
  const pa = ukPersonalAllowance(income)

  // Every band starts where the (possibly tapered) allowance ends and moves down with it above
  // £100,000. Fixed gross limits such as £50,270 would widen the lower bands there and understate
  // the tax by up to £2,514. At £125,140 the allowance is nil, so gross and taxable income agree.
  const bands = [
    { name: 'Personal Allowance', from: 0, to: pa, rate: 0, color: 'bg-green-700' },
    ...BANDS[region].map((b, i, all) => ({ ...b, from: pa + (i > 0 ? all[i - 1].to : 0), to: pa + b.to })),
  ]

  // 60% trap (67.5% in Scotland): each extra £2 also takes away £1 of allowance, so the band rate
  // counts one and a half times. Marginal rate is income tax on the next pound (NI not included).
  const in60pctTrap = income >= 100_000 && income < 125_140
  const bandRate = (bands.find(b => income < b.to) ?? bands[bands.length - 1]).rate
  const marginalRate = in60pctTrap ? bandRate * 1.5 : bandRate

  const breakdown = bands.map(b => {
    if (income <= b.from) return { ...b, taxable: 0, tax: 0 }
    const taxable = Math.min(income, b.to) - b.from
    return { ...b, taxable: Math.max(0, taxable), tax: Math.max(0, taxable) * b.rate / 100 }
  }).filter(b => b.taxable > 0)

  const totalTax = breakdown.reduce((s, b) => s + b.tax, 0)
  const effectiveRate = income > 0 ? (totalTax / income) * 100 : 0

  return { breakdown, totalTax, effectiveRate, marginalRate, in60pctTrap, pa }
}

export default function TaxBracketVisualizerCalculator() {
  const [income, setIncome] = useState('55000')
  const [region, setRegion] = useState<TaxRegion>('ruk')

  const i = parseFloat(income.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(i, region), [i, region])

  return (
    <div className="space-y-6">
      <div><label className="block text-sm font-medium mb-2">Annual Gross Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-2xl font-bold text-center focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Gross Income" /></div></div>

      <ScottishToggle region={region} onChange={setRegion} note="six bands on pay, pensions, profits and rent" />

      {i > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          {/* Visual bar */}
          <div className="flex rounded-full h-8 overflow-hidden">
            {result.breakdown.map(b => (
              <div key={b.name} className={`${b.color} relative`} style={{ width: `${(b.taxable / i) * 100}%` }} title={`${b.name}: ${formatCurrency(b.taxable)}`}>
                {(b.taxable / i) > 0.1 && <span className="absolute inset-0 flex items-center justify-center text-white text-xs font-bold">{b.rate}%</span>}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total Tax</p><p className="text-xl font-bold text-destructive">{formatCurrency(result.totalTax)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Effective Rate</p><p className="text-xl font-bold">{formatPercent(result.effectiveRate)}</p></div>
            <div className={`rounded-xl p-4 text-center ${result.marginalRate >= 60 ? 'bg-red-100 dark:bg-red-950' : 'bg-muted/50'}`}><p className="text-xs text-muted-foreground">Marginal income tax rate (excl. NI)</p><p className={`text-xl font-bold ${result.marginalRate >= 60 ? 'text-red-700 dark:text-red-400' : ''}`}>{result.marginalRate}%</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Personal Allowance</p><p className="text-xl font-bold text-green-700 dark:text-green-400">{formatCurrency(result.pa)}</p></div>
          </div>

          {result.in60pctTrap && (
            <div className="rounded-xl bg-red-100 dark:bg-red-950 p-4 text-sm text-red-800 dark:text-red-300 text-center">
              <p className="font-bold">{result.marginalRate}% Tax Trap!</p>
              <p>Between £100K-£125,140, you lose £1 of Personal Allowance for every £2 earned, so the marginal income tax rate is {result.marginalRate}% ({result.marginalRate + 2}% with National Insurance). Consider pension contributions to reduce income below £100K.</p>
            </div>
          )}

          <div className="space-y-2">
            {result.breakdown.map(b => (
              <div key={b.name} className="flex items-center gap-2 sm:gap-3">
                <div className={`w-3 h-3 rounded-full ${b.color} shrink-0`} />
                <span className="text-sm flex-1">{b.name}</span>
                <span className="text-xs sm:text-sm text-muted-foreground">{formatCurrency(b.taxable)}</span>
                <span className="text-sm font-bold min-w-[4.25rem] sm:min-w-20 text-right">{formatCurrency(b.tax)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
