import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import ScottishToggle from '@/components/ScottishToggle'
import type { TaxRegion } from '@/data/scottish-income-tax'

// Employee tax relief for the extra household costs of working from home ended on
// 6 April 2026 (s360B ITEPA 2003, inserted by FA 2026 s.21). Claims for the four previous tax
// years are still allowed, at £6 a week without receipts for costs, where the employer required
// homeworking (HMRC asks for evidence of that requirement; the 2022/23 year closes on 5 April 2027).
// Employers can still pay £6 a week (£26 a month) tax-free under s316A ITEPA 2003.
const FLAT_RATE_WEEKLY = 6
const EMPLOYER_TAX_FREE_MONTHLY = 26
const CLAIM_YEARS = ['2025-26', '2024-25', '2023-24', '2022-23']
const MAX_WEEKS = 52

// Relief is worth the reader's own rate in the year claimed for. Scottish rates: gov.scot, Scottish Income Tax
// 2022 to 2023 and 2023 to 2024; gov.uk, Income Tax rates and allowances for current and past years.
type Band = { id: string; name: string; rate: number }
const RUK_BANDS: Band[] = [{ id: 'basic', name: 'Basic', rate: 0.20 }, { id: 'higher', name: 'Higher', rate: 0.40 }, { id: 'top', name: 'Additional', rate: 0.45 }]
const scottishBands = (taxYear: string): Band[] => [
  { id: 'starter', name: 'Starter', rate: 0.19 },
  { id: 'basic', name: 'Basic', rate: 0.20 },
  { id: 'intermediate', name: 'Intermediate', rate: 0.21 },
  { id: 'higher', name: 'Higher', rate: taxYear === '2022-23' ? 0.41 : 0.42 },
  // The Advanced band started in 2024/25
  ...(taxYear === '2022-23' || taxYear === '2023-24' ? [] : [{ id: 'advanced', name: 'Advanced', rate: 0.45 }]),
  { id: 'top', name: 'Top', rate: taxYear === '2022-23' ? 0.46 : taxYear === '2023-24' ? 0.47 : 0.48 },
]
const bandsFor = (region: TaxRegion, taxYear: string) => (region === 'scotland' ? scottishBands(taxYear) : RUK_BANDS)
// A band that does not exist for the chosen year or nation falls back to the one those earners were in
const FALLBACK: Record<string, string> = { starter: 'basic', intermediate: 'basic', advanced: 'higher' }

function calculate(taxYear: string, taxRate: number, weeksWfh: number, useActual: boolean, actualCosts: number) {
  const reliefAvailable = CLAIM_YEARS.includes(taxYear)
  const claimAmount = reliefAvailable ? (useActual ? actualCosts : FLAT_RATE_WEEKLY * weeksWfh) : 0
  const taxRelief = claimAmount * taxRate
  const employerTaxFree = FLAT_RATE_WEEKLY * weeksWfh

  return { claimAmount, taxRelief, taxRate: Math.round(taxRate * 100), isFlat: !useActual, reliefAvailable, employerTaxFree }
}

export default function WorkFromHomeTaxReliefCalculator() {
  const [taxYear, setTaxYear] = useState('2026-27')
  const [region, setRegion] = useState<TaxRegion>('ruk')
  const [band, setBand] = useState('basic')
  const [weeks, setWeeks] = useState('48')
  const [useActual, setUseActual] = useState(false)
  const [actual, setActual] = useState('500')

  // A cleared or zero weeks field means no weeks, not the default 48; capped at 52 weeks a year
  const w = Math.min(MAX_WEEKS, Math.max(0, parseInt(weeks) || 0))
  const a = Math.max(0, parseFloat(actual.replace(/[£,\s]/g, '')) || 0)
  const bands = bandsFor(region, taxYear)
  const chosen = bands.find((b) => b.id === band) ?? bands.find((b) => b.id === FALLBACK[band]) ?? bands[0]
  const result = useMemo(() => calculate(taxYear, chosen.rate, w, useActual, a), [taxYear, chosen.rate, w, useActual, a])
  const needWeeks = w === 0 && (!result.reliefAvailable || result.isFlat)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Tax Year</label><select value={taxYear} onChange={(e) => setTaxYear(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Tax Year"><option value="2026-27">2026/27 (relief abolished)</option><option value="2025-26">2025/26 (backdated claim)</option><option value="2024-25">2024/25 (backdated claim)</option><option value="2023-24">2023/24 (backdated claim)</option><option value="2022-23">2022/23 (backdated claim)</option></select></div>
        <div>
          <label className="block text-sm font-medium mb-2">Tax Band</label>
          <select value={chosen.id} onChange={(e) => setBand(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Tax Band">{bands.map((b) => <option key={b.id} value={b.id}>{b.name} ({Math.round(b.rate * 100)}%)</option>)}</select>
          <div className="mt-2"><ScottishToggle region={region} onChange={setRegion} note="in that year" /></div>
        </div>
        <div><label className="block text-sm font-medium mb-2">Weeks Working from Home</label><input type="number" min="0" max={MAX_WEEKS} value={weeks} onChange={(e) => setWeeks(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weeks Working from Home" /></div>
      </div>

      {result.reliefAvailable && (
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={useActual} onChange={(e) => setUseActual(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Use actual costs (need receipts)</span></label>
      )}

      {result.reliefAvailable && useActual && (
        <div><label className="block text-sm font-medium mb-2">Actual Additional Costs (annual)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={actual} onChange={(e) => setActual(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Actual Additional Costs (annual)" /></div></div>
      )}

      <div className="space-y-4 animate-fade-in-up">
        {result.reliefAvailable ? (
          <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center">
            <p className="text-sm text-muted-foreground">Tax Relief (money back)</p>
            <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.taxRelief)}</p>
            <p className="text-sm text-muted-foreground mt-1">{result.taxRate}% of {formatCurrency(result.claimAmount)} claim</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-destructive/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Employee Tax Relief for 2026/27</p>
            <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(0)}</p>
            <p className="text-sm text-muted-foreground mt-1">Abolished from 6 April 2026</p>
          </div>
        )}
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          {needWeeks && <p className="font-medium text-foreground">Enter the number of weeks you worked from home (1 to {MAX_WEEKS}).</p>}
          {result.reliefAvailable ? (
            <>
              <p className="font-medium text-foreground">{result.isFlat ? 'Flat rate claim' : 'Actual costs claim'}:</p>
              {result.isFlat ? (
                <>
                  {w > 0 && <p>£{FLAT_RATE_WEEKLY}/week flat rate x {w} weeks = {formatCurrency(result.claimAmount)}</p>}
                  <p>No receipts for costs, but you must send evidence that you had to work from home: a copy of your contract if it says so, or something else that states it, such as a letter from your employer. The 2022/23 year closes on 5 April 2027.</p>
                </>
              ) : (
                <p>You'll need receipts or bills for the additional costs (e.g. higher energy bills), and evidence that you had to work from home.</p>
              )}
              <p>Claim online through GOV.UK or on form P87 if you do not file a tax return. If you do, {taxYear === '2025-26' ? 'put it in your 2025/26 return, due by 31 January 2027' : taxYear === '2024-25' ? 'change your 2024/25 return by 31 January 2027, or write to HMRC after that' : 'write to HMRC, because it is too late to change that return'}.</p>
              <p>Your employer must have required you to work from home; choosing to is not enough. You cannot claim costs your employer has already paid back.</p>
            </>
          ) : (
            <>
              <p className="font-medium text-foreground">What is still available:</p>
              <p>Your employer can pay you up to £{FLAT_RATE_WEEKLY} a week (£{EMPLOYER_TAX_FREE_MONTHLY} a month) tax-free towards homeworking costs{w > 0 && <>, which is {formatCurrency(result.employerTaxFree)} over {w} weeks</>}.</p>
              <p>You can still claim relief for 2022/23 to 2025/26 if your employer required you to work from home in those years. Pick one of those years above to see the value.</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
