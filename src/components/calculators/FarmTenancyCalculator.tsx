import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { RENT_BENCHMARKS, AGREEMENTS, isWideInterval, toPerAcre, type AgreementId } from '@/data/farm-rents'

// Benchmarks: Defra, Farm rents in England 2024/25, dataset table 3, held in src/data/farm-rents.ts
// and shared with the land rent page. England only.
type LandType = 'arable' | 'mixed' | 'grassland' | 'upland'

// Each land use starts from the closest Defra farm type. Mixed starts from all farms, because Defra's
// own mixed group also holds pig, poultry and horticulture farms.
const LAND_TYPES: Record<LandType, { label: string; cropRevenue: boolean; defaultBenchmark: string }> = {
  arable: { label: 'Arable', cropRevenue: true, defaultBenchmark: 'cereals' },
  mixed: { label: 'Mixed', cropRevenue: true, defaultBenchmark: 'england' },
  grassland: { label: 'Lowland grassland', cropRevenue: false, defaultBenchmark: 'lowland-grazing' },
  upland: { label: 'Upland / LFA grazing', cropRevenue: false, defaultBenchmark: 'lfa-grazing' },
}

const GROUPS = Array.from(new Set(RENT_BENCHMARKS.map((b) => b.group)))

function calculate(hectares: number, benchmarkPerHa: number | null, currentRent: number, yieldPerHa: number, pricePerTonne: number) {
  const difference = benchmarkPerHa === null || currentRent <= 0 ? null : currentRent - hectares * benchmarkPerHa
  const revenue = hectares * yieldPerHa * pricePerTonne
  const rentAsPctRevenue = revenue > 0 && currentRent > 0 ? (currentRent / revenue) * 100 : null

  return { difference, revenue, rentAsPctRevenue, perHa: hectares > 0 ? currentRent / hectares : 0 }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function FarmTenancyCalculator() {
  const [ha, setHa] = useState('100')
  const [type, setType] = useState<LandType>('arable')
  const [benchmarkId, setBenchmarkId] = useState(LAND_TYPES.arable.defaultBenchmark)
  const [agreement, setAgreement] = useState<AgreementId>('fbt')
  const [rent, setRent] = useState('22000')
  // Defaults: 8 t/ha winter wheat; £210/t is close to AHDB UK feed wheat futures for
  // May 2027 (£209.25/t, Arable Market Report, 21 December 2026).
  const [yld, setYld] = useState('8')
  const [price, setPrice] = useState('210')

  const h = Math.max(0, parseFloat(ha) || 0)
  const r = Math.max(0, parseFloat(rent.replace(/[£,\s]/g, '')) || 0)
  const y = Math.max(0, parseFloat(yld) || 0)
  const p = Math.max(0, parseFloat(price.replace(/[£,\s]/g, '')) || 0)
  const benchmark = RENT_BENCHMARKS.find((b) => b.id === benchmarkId) ?? RENT_BENCHMARKS[0]
  const figures = benchmark.perHa[agreement]
  const average = figures ? figures[0] : null
  const showRevenue = LAND_TYPES[type].cropRevenue
  const result = useMemo(() => calculate(h, average, r, y, p), [h, average, r, y, p])
  const above = result.difference !== null && result.difference > 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Hectares</label><input type="number" min="1" max="5000" value={ha} onChange={(e) => setHa(e.target.value)} className={inputClass} aria-label="Hectares" /></div>
        <div><label className="block text-sm font-medium mb-2">Current Annual Rent</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={rent} onChange={(e) => setRent(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Current Annual Rent" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Land Use</label><select value={type} onChange={(e) => { const t = e.target.value as LandType; setType(t); setBenchmarkId(LAND_TYPES[t].defaultBenchmark) }} className={inputClass} aria-label="Land Use">{(Object.entries(LAND_TYPES) as [LandType, typeof LAND_TYPES[LandType]][]).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Farm Type or Region (Defra 2024/25)</label><select value={benchmark.id} onChange={(e) => setBenchmarkId(e.target.value)} className={inputClass} aria-label="Farm type or region to compare with">
          {GROUPS.map((g) => (
            <optgroup key={g} label={g}>
              {RENT_BENCHMARKS.filter((b) => b.group === g).map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </optgroup>
          ))}
        </select></div>
        <div><label className="block text-sm font-medium mb-2">Type of Agreement</label><select value={agreement} onChange={(e) => setAgreement(e.target.value as AgreementId)} className={inputClass} aria-label="Type of agreement">{(Object.entries(AGREEMENTS) as [AgreementId, string][]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        {showRevenue && (
          <>
            <div><label className="block text-sm font-medium mb-2">Crop Yield (t/ha)</label><input type="number" min="0" step="0.1" value={yld} onChange={(e) => setYld(e.target.value)} className={inputClass} aria-label="Crop Yield (t/ha)" /></div>
            <div><label className="block text-sm font-medium mb-2">Crop Price (£/t)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Crop Price (£ per tonne)" /></div></div>
          </>
        )}
      </div>

      {h > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Your Rent/ha</p><p className="text-lg font-bold">{r > 0 ? formatCurrency(result.perHa) : 'n/a'}</p>{r > 0 && <p className="text-xs text-muted-foreground">{formatCurrency(toPerAcre(result.perHa))} an acre</p>}</div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Defra Average/ha</p><p className="text-lg font-bold">{average === null ? 'Not published' : formatCurrency(average)}</p>{average !== null && <p className="text-xs text-muted-foreground">{formatCurrency(toPerAcre(average))} an acre</p>}</div>
            <div className={`rounded-xl p-3 text-center ${result.difference === null ? 'bg-muted/50' : above ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}><p className="text-xs text-muted-foreground">vs Average, per Year</p>{result.difference === null ? <p className="text-sm font-medium text-muted-foreground mt-1">{average === null ? 'No Defra average' : 'Enter your rent'}</p> : <p className={`text-lg font-bold ${above ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{above ? '+' : ''}{formatCurrency(result.difference)}</p>}</div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Rent as % of Crop Revenue</p>{showRevenue ? <p className="text-lg font-bold">{result.rentAsPctRevenue === null ? 'n/a' : `${result.rentAsPctRevenue.toFixed(1)}%`}</p> : <p className="text-sm font-medium text-muted-foreground mt-1">Not meaningful for grazing land</p>}</div>
          </div>
          {figures && isWideInterval(figures) && <p className="text-sm text-amber-700 dark:text-amber-400 text-center">Wide confidence interval: Defra&apos;s 95% range for this average is £{figures[1]} to £{figures[2]} per hectare, so treat the comparison with care.</p>}
          {showRevenue && <p className="text-xs text-muted-foreground text-center">Crop revenue: {h} ha × {y} t/ha × {formatCurrency(p)}/t = {formatCurrency(result.revenue)}</p>}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Averages are from Defra&apos;s Farm Rents in England 2024/25 statistics (updated 12 March 2026) and cover England only; Scotland, Wales and Northern Ireland are not included. FAT means a tenancy agreed before 1 September 1995, mostly under the Agricultural Holdings Act 1986. Actual rents depend on land quality, buildings, location and the lease terms.</p>
            <p className="mt-2">Planning a review? On a Farm Business Tenancy in England or Wales, written notice must usually be given at least 12 months, and less than 24 months, before the review date. The rent can go down as well as up.</p>
          </div>
        </div>
      )}
    </div>
  )
}
