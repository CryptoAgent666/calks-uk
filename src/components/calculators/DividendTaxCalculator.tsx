import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import ScottishToggle from '@/components/ScottishToggle'
import { scottishSliceTax, type TaxRegion } from '@/data/scottish-income-tax'

const DIVIDEND_ALLOWANCE = 500
const PERSONAL_ALLOWANCE = 12_570
const TAPER_THRESHOLD = 100_000
const BASIC_BAND = 37_700 // taxable income
const HIGHER_LIMIT = 125_140 // taxable income
// The bands, the £500 allowance and the taper are the same in both years; the two lower rates rose in April 2026
type DividendYear = '2026/27' | '2025/26'
const YEARS: Record<DividendYear, { basic: number; higher: number; additional: number }> = {
  '2026/27': { basic: 0.1075, higher: 0.3575, additional: 0.3935 },
  '2025/26': { basic: 0.0875, higher: 0.3375, additional: 0.3935 },
}
const SALARY_RATES = { basic: 0.20, higher: 0.40, additional: 0.45 }

function personalAllowance(totalIncome: number) {
  return Math.max(0, PERSONAL_ALLOWANCE - Math.floor(Math.max(0, totalIncome - TAPER_THRESHOLD) / 2))
}

// Tax on a slice of taxable income [from, to) at the given band rates
function sliceTax(from: number, to: number, r: { basic: number; higher: number; additional: number }) {
  const part = (lo: number, hi: number) => Math.max(0, Math.min(to, hi) - Math.max(from, lo))
  return { basic: part(0, BASIC_BAND), higher: part(BASIC_BAND, HIGHER_LIMIT), additional: part(HIGHER_LIMIT, Infinity), tax: part(0, BASIC_BAND) * r.basic + part(BASIC_BAND, HIGHER_LIMIT) * r.higher + part(HIGHER_LIMIT, Infinity) * r.additional }
}

// Income tax on the other income. In 2025/26 the Scottish starter and basic bands ended at £2,827 and £14,921 of
// taxable income, not £3,967 and £16,956, so the pay in between was taxed 1 point more.
function otherIncomeTax(taxable: number, region: TaxRegion, year: DividendYear) {
  if (region === 'ruk') return sliceTax(0, taxable, SALARY_RATES).tax
  const between = (lo: number, hi: number) => Math.max(0, Math.min(taxable, hi) - lo)
  return scottishSliceTax(0, taxable, '2026/27') + (year === '2025/26' ? 0.01 * (between(2_827, 3_967) + between(14_921, 16_956)) : 0)
}

function split(dividends: number, otherIncome: number, year: DividendYear, region: TaxRegion, moved: number) {
  const RATES = YEARS[year]
  const pct = (r: number) => `${(r * 100).toFixed(2)}%`
  // Personal Allowance goes to other (non-savings) income first, except the part `moved` to dividends; tapered on total income
  const pa = personalAllowance(otherIncome + dividends)
  const coveredByPA = Math.min(dividends, Math.max(0, pa - otherIncome)) + moved
  const taxableOther = Math.max(0, otherIncome - pa) + moved
  const afterPA = dividends - coveredByPA
  const allowanceUsed = Math.min(afterPA, DIVIDEND_ALLOWANCE)
  const taxableDividends = afterPA - allowanceUsed

  // Dividends sit on top of other income; the £500 allowance still uses up band space
  const start = taxableOther + allowanceUsed
  const bands = sliceTax(start, start + taxableDividends, RATES)
  const breakdown: { band: string; amount: number; rate: number; tax: number }[] = []
  if (bands.basic > 0) breakdown.push({ band: `Basic Rate (${pct(RATES.basic)})`, amount: bands.basic, rate: RATES.basic, tax: bands.basic * RATES.basic })
  if (bands.higher > 0) breakdown.push({ band: `Higher Rate (${pct(RATES.higher)})`, amount: bands.higher, rate: RATES.higher, tax: bands.higher * RATES.higher })
  if (bands.additional > 0) breakdown.push({ band: `Additional Rate (${pct(RATES.additional)})`, amount: bands.additional, rate: RATES.additional, tax: bands.additional * RATES.additional })

  // Personal Allowance lost to the taper raises the tax on the other income too
  const paWithout = personalAllowance(otherIncome)
  const otherTaxWithout = otherIncomeTax(Math.max(0, otherIncome - paWithout), region, year)
  const otherTaxWith = otherIncomeTax(taxableOther, region, year)
  const taperCost = Math.max(0, otherTaxWith - otherTaxWithout)

  const tax = bands.tax
  return { dividends, moved, coveredByPA, allowanceUsed, taxableDividends, tax, taperCost, effectiveRate: dividends > 0 ? ((tax + taperCost) / dividends) * 100 : 0, breakdown }
}

// Only up to 2026/27: from 2027/28 the allowance must go to pay, pensions and profits first (s25(3A), Finance Act 2026 s6(6)).
// The allowance is set against income in the way that cuts the whole bill most (ITA 2007 s25(2)). Other income normally
// takes it all. Moving just enough to dividends to fill the basic-rate band with other income can beat that, because the
// £500 allowance then covers dividends that would be taxed at the higher rate.
function calculate(dividends: number, otherIncome: number, year: DividendYear = '2026/27', region: TaxRegion = 'ruk') {
  const plain = split(dividends, otherIncome, year, region, 0)
  const pa = personalAllowance(otherIncome + dividends)
  const toMove = Math.min(BASIC_BAND - Math.max(0, otherIncome - pa), plain.taxableDividends)
  if (toMove <= 0 || toMove > Math.min(pa, otherIncome)) return { ...plain, saved: 0 }
  const other = split(dividends, otherIncome, year, region, toMove)
  const saved = plain.tax + plain.taperCost - other.tax - other.taperCost
  return saved >= 0.005 ? { ...other, saved } : { ...plain, saved: 0 }
}

export default function DividendTaxCalculator() {
  const [dividends, setDividends] = useState('')
  const [otherIncome, setOtherIncome] = useState('12570')
  const [year, setYear] = useState<DividendYear>('2026/27')
  const [region, setRegion] = useState<TaxRegion>('ruk')

  const d = parseFloat(dividends.replace(/[£,\s]/g, '')) || 0
  const o = Math.max(0, parseFloat(otherIncome.replace(/[£,\s]/g, '')) || 0)
  const result = useMemo(() => calculate(d, o, year, region), [d, o, year, region])
  // A blank box is not a 0: the other income decides the rate, and over £100,000 even £500 of dividends costs tax
  const needsOther = otherIncome.trim() === '' && d > 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="div-amount" className="block text-sm font-medium mb-2">Total Dividends</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="div-amount" type="text" inputMode="numeric" value={dividends} onChange={(e) => setDividends(e.target.value)} placeholder="30,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Total Dividends" />
          </div>
          <p className="text-xs text-muted-foreground mt-1">Leave out dividends from shares in an ISA or a pension: they are tax-free</p>
        </div>
        <div>
          <label htmlFor="div-other" className="block text-sm font-medium mb-2">Other Income (salary, etc.)</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="div-other" type="text" inputMode="numeric" value={otherIncome} onChange={(e) => setOtherIncome(e.target.value)} placeholder="12,570" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Other Income (salary, etc.)" />
          </div>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="div-year" className="block text-sm font-medium mb-2">Tax Year</label>
          <select id="div-year" value={year} onChange={(e) => setYear(e.target.value as DividendYear)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="2026/27">2026/27 (now, to 5 April 2027)</option>
            <option value="2025/26">2025/26 (return due 31 Jan 2027)</option>
          </select>
        </div>
      </div>
      <ScottishToggle region={region} onChange={setRegion} note="changes the tax on your other income, not on dividends" />

      {needsOther && (
        <p className="text-sm text-muted-foreground" role="status">Enter your other income to see the tax on your dividends. Type 0 if you have none.</p>
      )}
      {d > 0 && !needsOther && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Dividends</p><p className="text-lg font-bold">{formatCurrency(result.dividends)}</p></div>
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">{result.taperCost > 0 ? 'Tax due to dividends' : 'Tax on Dividends'}, {year}</p><p className="text-lg font-bold text-destructive">{formatCurrency(result.tax + result.taperCost)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Effective Rate</p><p className="text-lg font-bold">{formatPercent(result.effectiveRate)}</p></div>
          </div>

          {(result.breakdown.length > 0 || result.coveredByPA > 0) && (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Band</th><th className="text-right py-2 font-medium text-muted-foreground">Amount</th><th className="text-right py-2 font-medium text-muted-foreground">Tax</th></tr></thead>
              <tbody>
                {result.coveredByPA > 0 && <tr className="border-b border-border/50"><td className="py-2.5 text-green-600">{result.moved > 0 ? 'Personal Allowance set against dividends' : 'Unused Personal Allowance'}</td><td className="text-right tabular-nums">{formatCurrency(result.coveredByPA)}</td><td className="text-right tabular-nums">{formatCurrency(0)}</td></tr>}
                <tr className="border-b border-border/50"><td className="py-2.5 text-green-600">Dividend Allowance</td><td className="text-right tabular-nums">{formatCurrency(result.allowanceUsed)}</td><td className="text-right tabular-nums">{formatCurrency(0)}</td></tr>
                {result.breakdown.map((b) => (
                  <tr key={b.band} className="border-b border-border/50"><td className="py-2.5">{b.band}</td><td className="text-right tabular-nums">{formatCurrency(b.amount)}</td><td className="text-right tabular-nums font-medium">{formatCurrency(b.tax)}</td></tr>
                ))}
                {result.taperCost > 0 && <tr className="border-b border-border/50"><td className="py-2.5">Extra tax on other income ({result.moved > 0 ? 'less Personal Allowance left for it' : 'Personal Allowance taper'})</td><td className="text-right tabular-nums"></td><td className="text-right tabular-nums font-medium">{formatCurrency(result.taperCost)}</td></tr>}
              </tbody>
            </table>
          )}
          {result.moved > 0 && <p className="text-xs text-muted-foreground">The Personal Allowance is set against income in the way that cuts your whole bill most. Here {formatCurrency(result.moved)} of it goes to your dividends, so {formatCurrency(result.moved)} more of your other income is taxed. That is {formatCurrency(result.saved)} cheaper than using it all on other income. This stops on 6 April 2027, when the allowance has to be used on pay, pensions and profits first.</p>}
          {o + d > TAPER_THRESHOLD && result.taperCost > 0 && <p className="text-xs text-muted-foreground">Total income is over £100,000, so the Personal Allowance shrinks by £1 for every £2 above it. The extra tax falls on your other income (shown at {region === 'scotland' ? 'Scottish' : 'England, Wales and NI'} rates) and is included in the effective rate.</p>}
        </div>
      )}
    </div>
  )
}
