import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { estimatePremium, regionFactor, REGIONS, ABI_AVERAGE_PAID, ABI_AVERAGE_PAID_PERIOD, CONFUSED_PERIOD, MAX_NCB_YEARS_17_20, MSM_PAID_BY_LICENCE_YEARS, type AgeGroup, type CoverType, type Region } from '@/data/car-insurance-model'

const selectClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const REGION_OPTIONS = [...REGIONS].sort((a, b) => a.label.localeCompare(b.label))

export default function CarInsuranceEstimateCalculator() {
  const [age, setAge] = useState<AgeGroup>('30-39')
  const [region, setRegion] = useState<Region>('uk')
  const [cover, setCover] = useState<CoverType>('comprehensive')
  const [ncb, setNcb] = useState('5')
  // A driver aged 17 to 20 cannot have 5 years. The figure is kept for the way back to the age it belongs to, and to
  // no other: someone of 20 who looks at the price from 21 still has 0
  const [was, setWas] = useState<{ age: AgeGroup; ncb: string } | null>(null)
  const [group, setGroup] = useState('15')
  const [miles, setMiles] = useState('8000')

  // A blank or impossible entry gets a message, never a silent default
  const n = /^\d{1,2}$/.test(ncb.trim()) ? parseInt(ncb) : NaN
  const groupMatch = group.trim().match(/^(\d{1,2})\s*[A-Za-z]?$/) // "21" or "21E"
  const g = groupMatch ? parseInt(groupMatch[1]) : NaN
  const milesText = miles.replace(/[,\s]/g, '')
  const m = /^\d+$/.test(milesText) ? parseInt(milesText) : NaN
  const error = Number.isNaN(n)
    ? 'Enter your no-claims years as a whole number, or 0 if you have none.'
    : age === '17-20' && n > MAX_NCB_YEARS_17_20
      ? `A driver aged 17 to 20 can have ${MAX_NCB_YEARS_17_20} no-claims years at most. Enter 0 for a first policy.`
      : !(g >= 1 && g <= 50)
        ? 'Enter an insurance group from 1 to 50.'
        : !(m >= 1 && m <= 100000)
          ? 'Enter your yearly mileage, up to 100,000 miles.'
          : null
  const chooseAge = (next: AgeGroup) => {
    setAge(next)
    if (next === '17-20' && !(parseInt(ncb) <= MAX_NCB_YEARS_17_20)) { setWas({ age, ncb }); setNcb('0') }
    else if (was?.age === next) { setNcb(was.ncb); setWas(null) }
  }
  const result = useMemo(() => estimatePremium(age, cover, n, g, m, region), [age, cover, n, g, m, region])
  const rf = regionFactor(region)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Age Group</label><select value={age} onChange={(e) => chooseAge(e.target.value as AgeGroup)} className={selectClass} aria-label="Age Group"><option value="17-20">17-20</option><option value="21-29">21-29</option><option value="30-39">30-39</option><option value="40-49">40-49</option><option value="50-59">50-59</option><option value="60-69">60-69</option><option value="70-79">70-79</option><option value="80+">80+</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Where You Live</label><select value={region} onChange={(e) => setRegion(e.target.value as Region)} className={selectClass} aria-label="Where You Live"><option value="uk">UK average</option>{REGION_OPTIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Cover Level</label><select value={cover} onChange={(e) => setCover(e.target.value as CoverType)} className={selectClass} aria-label="Cover Level"><option value="comprehensive">Comprehensive</option><option value="tpft">Third Party Fire & Theft</option><option value="tpo">Third Party Only</option></select></div>
        <div><label className="block text-sm font-medium mb-2">No Claims Bonus (years)</label><input type="number" min="0" max={age === '17-20' ? MAX_NCB_YEARS_17_20 : 30} value={ncb} onChange={(e) => { setNcb(e.target.value); setWas(null) }} className={selectClass} aria-label="No Claims Bonus (years)" /></div>
        <div><label className="block text-sm font-medium mb-2">Insurance Group (1-50)</label><input type="text" inputMode="numeric" value={group} onChange={(e) => setGroup(e.target.value)} className={selectClass} aria-label="Insurance Group (1-50)" /></div>
        <div><label className="block text-sm font-medium mb-2">Annual Mileage</label><input type="text" inputMode="numeric" value={miles} onChange={(e) => setMiles(e.target.value)} className={selectClass} aria-label="Annual Mileage" /></div>
      </div>

      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Estimated Annual Premium</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.netPremium)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyPremium)} for each month of cover (paying by instalments usually costs more)</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Before NCB</p><p className="text-lg font-bold">{formatCurrency(result.grossPremium)}</p></div>
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-center"><p className="text-xs text-muted-foreground">NCB Discount ({result.ncbPct}%)</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{result.discount > 0 ? '-' : ''}{formatCurrency(result.discount)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Area Factor</p><p className="text-lg font-bold">×{rf.toFixed(2)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Group</p><p className="text-lg font-bold">{g} of 50</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          {n === 0 && age !== '17-20' && <p className="mb-2 text-foreground">Passed your test in the last year or two? Expect to pay more than this. MoneySuperMarket's median price for drivers in their first year with a licence was {formatCurrency(Math.round(MSM_PAID_BY_LICENCE_YEARS[0].median))} in October 2026.</p>}
          <p>An estimate, not a quote, for a full licence holder's own car (not a van or a learner's policy). It is set from Confused.com's average quotes by age and region ({CONFUSED_PERIOD}) and the prices MoneySuperMarket customers paid (October 2026), and includes 12% Insurance Premium Tax. The average price paid across all ages is £{ABI_AVERAGE_PAID} (ABI, {ABI_AVERAGE_PAID_PERIOD}). Insurers also price your exact postcode, occupation, claims and convictions, the car's value and modifications, and your excess, so a real quote can land well above or below this figure.</p>
        </div>
      </div>}
    </div>
  )
}
