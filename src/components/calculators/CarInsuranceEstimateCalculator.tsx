import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { estimatePremium, regionFactor, REGIONS, ABI_AVERAGE_PAID, ABI_AVERAGE_PAID_PERIOD, CONFUSED_PERIOD, type AgeGroup, type CoverType, type Region } from '@/data/car-insurance-model'

const selectClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const REGION_OPTIONS = [...REGIONS].sort((a, b) => a.label.localeCompare(b.label))

export default function CarInsuranceEstimateCalculator() {
  const [age, setAge] = useState<AgeGroup>('30-39')
  const [region, setRegion] = useState<Region>('uk')
  const [cover, setCover] = useState<CoverType>('comprehensive')
  const [ncb, setNcb] = useState('5')
  const [group, setGroup] = useState('15')
  const [miles, setMiles] = useState('8000')

  const n = Math.max(0, parseInt(ncb) || 0)
  const g = Math.min(50, Math.max(1, parseInt(group) || 15)) // insurance groups run 1-50
  const m = parseInt(miles) || 8000
  const result = useMemo(() => estimatePremium(age, cover, n, g, m, region), [age, cover, n, g, m, region])
  const rf = regionFactor(region)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Age Group</label><select value={age} onChange={(e) => setAge(e.target.value as AgeGroup)} className={selectClass} aria-label="Age Group"><option value="17-20">17-20</option><option value="21-29">21-29</option><option value="30-39">30-39</option><option value="40-49">40-49</option><option value="50-59">50-59</option><option value="60-69">60-69</option><option value="70+">70+</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Where You Live</label><select value={region} onChange={(e) => setRegion(e.target.value as Region)} className={selectClass} aria-label="Where You Live"><option value="uk">UK average</option>{REGION_OPTIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Cover Level</label><select value={cover} onChange={(e) => setCover(e.target.value as CoverType)} className={selectClass} aria-label="Cover Level"><option value="comprehensive">Comprehensive</option><option value="tpft">Third Party Fire & Theft</option><option value="tpo">Third Party Only</option></select></div>
        <div><label className="block text-sm font-medium mb-2">No Claims Bonus (years)</label><input type="number" min="0" max="9" value={ncb} onChange={(e) => setNcb(e.target.value)} className={selectClass} aria-label="No Claims Bonus (years)" /></div>
        <div><label className="block text-sm font-medium mb-2">Insurance Group (1-50)</label><input type="number" min="1" max="50" value={group} onChange={(e) => setGroup(e.target.value)} className={selectClass} aria-label="Insurance Group (1-50)" /></div>
        <div><label className="block text-sm font-medium mb-2">Annual Mileage</label><input type="number" min="1000" max="30000" step="1000" value={miles} onChange={(e) => setMiles(e.target.value)} className={selectClass} aria-label="Annual Mileage" /></div>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Estimated Annual Premium</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.netPremium)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyPremium)}/month if paid in one go (instalments usually cost more)</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Before NCB</p><p className="text-lg font-bold">{formatCurrency(result.grossPremium)}</p></div>
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-3 text-center"><p className="text-xs text-muted-foreground">NCB Discount ({result.ncbPct}%)</p><p className="text-lg font-bold text-green-700 dark:text-green-400">-{formatCurrency(result.discount)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Area Factor</p><p className="text-lg font-bold">×{rf.toFixed(2)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Group</p><p className="text-lg font-bold">{g} of 50</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>An estimate, not a quote. It is calibrated to the ABI average price paid (£{ABI_AVERAGE_PAID}, {ABI_AVERAGE_PAID_PERIOD}) and to Confused.com's average quotes by age and region ({CONFUSED_PERIOD}), and includes 12% Insurance Premium Tax. Insurers also price your exact postcode, occupation, claims and convictions, the car's value and modifications, and your excess, so a real quote can land well above or below this figure.</p>
        </div>
      </div>
    </div>
  )
}
