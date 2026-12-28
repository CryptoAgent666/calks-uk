import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Median kWh a year per kWp from homes on the Feed-in Tariff, average of the last five years, DESNZ. Northern Ireland is our estimate.
const REGIONS: [string, number][] = [
  ['England average', 874], ['North East', 879], ['North West', 841], ['Yorkshire and the Humber', 865], ['East Midlands', 875], ['West Midlands', 864],
  ['East of England', 892], ['London', 795], ['South East', 892], ['South West', 912], ['Wales', 881], ['Scotland', 803], ['Northern Ireland (estimate)', 850],
]
const INVERTER_COST = 800

/**
 * Starting price for a system on an existing home. DESNZ averages for 2025/26: £2,109 per kWp up to 4 kWp, £1,651 from 4 to 10, £1,320 above 10.
 * 4 kWp is the edge of two bands, so it takes £1,775. The straight line to it from 3 and from 5 kWp is ours.
 */
function startCost(kwp: number) {
  const rate = kwp <= 3 ? 2110 : kwp <= 4 ? 2110 - 335 * (kwp - 3) : kwp <= 5 ? 1775 - 125 * (kwp - 4) : 1650
  const cost = kwp > 10 ? Math.max(16500, kwp * 1320) : kwp * rate // a bigger system never costs less than a smaller one
  return String(Math.round(cost / 100) * 100)
}

function calculate(systemSize: number, yieldPerKwp: number, installCost: number, elecRate: number, exportRate: number, selfConsumption: number) {
  const annualGeneration = systemSize * yieldPerKwp
  const selfUsed = annualGeneration * (Math.min(100, Math.max(0, selfConsumption)) / 100)
  const exported = annualGeneration - selfUsed
  const savingsFromSelfUse = selfUsed * (elecRate / 100)
  const exportIncome = exported * (exportRate / 100)
  const annualBenefit = savingsFromSelfUse + exportIncome
  const paybackYears = annualBenefit > 0 ? installCost / annualBenefit : null
  const return25yr = annualBenefit * 25 - installCost - 2 * INVERTER_COST // an inverter lasts 10 to 12 years, so two are replaced in 25

  return { annualGeneration, selfUsed, exported, savingsFromSelfUse, exportIncome, annualBenefit, paybackYears, return25yr }
}

export default function SolarPanelCalculator() {
  const [size, setSize] = useState('4')
  const [region, setRegion] = useState('England average')
  const [roof, setRoof] = useState<'south' | 'eastwest'>('south')
  const [ownCost, setOwnCost] = useState<string | null>(null) // null until the reader types a price
  const [elecRate, setElecRate] = useState('26.32')
  const [exportRate, setExportRate] = useState('12')
  const [selfUse, setSelfUse] = useState('30')

  const sz = parseFloat(size) || 0
  const cost = ownCost ?? (sz > 0 ? startCost(sz) : '') // follows the size
  const c = parseFloat(cost.replace(/[£,\s]/g, ''))
  const hasCost = c >= 0 // a typed 0 is a system a grant paid for, a blank is not
  const er = parseFloat(elecRate) || 0
  const xr = parseFloat(exportRate) || 0
  const su = parseFloat(selfUse) || 0
  const missing = [elecRate, exportRate, selfUse].some((v) => v.trim() === '') // blank is not 0
  // East and west roofs make 15 to 20% less than south, Energy Saving Trust
  const perKwp = (REGIONS.find(([name]) => name === region)?.[1] ?? 874) * (roof === 'eastwest' ? 0.83 : 1)
  const result = useMemo(() => calculate(sz, perKwp, c, er, xr, su), [sz, perKwp, c, er, xr, su])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div><label htmlFor="solar-region" className="block text-sm font-medium mb-2">Where you live</label><select id="solar-region" value={region} onChange={(e) => setRegion(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">{REGIONS.map(([name]) => <option key={name} value={name}>{name}</option>)}</select></div>
        <div><label htmlFor="solar-roof" className="block text-sm font-medium mb-2">Roof faces</label><select id="solar-roof" value={roof} onChange={(e) => setRoof(e.target.value as 'south' | 'eastwest')} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"><option value="south">South, or not sure</option><option value="eastwest">East or west</option></select></div>
        <div><label className="block text-sm font-medium mb-2">System Size (kWp)</label><input type="number" min="0" max="20" step="0.5" value={size} onChange={(e) => setSize(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="System Size (kWp)" /></div>
        <div><label className="block text-sm font-medium mb-2">Installation Cost</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={cost} onChange={(e) => setOwnCost(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Installation Cost" /></div><p className="text-xs text-muted-foreground mt-1">Follows the size until you type a quote. Existing homes paid about £2,110 per kWp up to 4 kWp, £1,650 from 4 to 10 and £1,320 above 10 in 2025/26, without a battery</p></div>
        <div><label className="block text-sm font-medium mb-2">Electricity Rate (p/kWh)</label><input type="number" min="0" max="60" step="0.1" value={elecRate} onChange={(e) => setElecRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Electricity Rate (p/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Export Rate (p/kWh)</label><input type="number" min="0" max="30" step="0.1" value={exportRate} onChange={(e) => setExportRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Export Rate (p/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Self-Consumption (%)</label><input type="number" min="0" max="100" value={selfUse} onChange={(e) => setSelfUse(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Self-Consumption (%)" /><p className="text-xs text-muted-foreground mt-1">Without a battery, about 20% if you are out all day and 33% if you are home. Less for a system bigger than 4 kWp</p></div>
      </div>

      {!(sz > 0 && hasCost) && <p className="text-sm text-muted-foreground" role="status">Enter the {sz > 0 ? 'installation cost' : 'system size'} to see the saving.</p>}
      {sz > 0 && hasCost && missing && <p className="text-sm text-muted-foreground" role="status">Enter your electricity rate, export rate and self-consumption to see the saving. If you will not be paid for export, enter 0.</p>}
      {sz > 0 && hasCost && !missing && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Annual Saving</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.annualBenefit)}</p></div>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Payback Period</p><p className="text-lg font-bold text-primary">{result.paybackYears === null ? 'None' : `${result.paybackYears.toFixed(1)} years`}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Annual Generation</p><p className="text-lg font-bold">{Math.round(result.annualGeneration).toLocaleString('en-GB')} kWh</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">25yr Return</p><p className="text-lg font-bold">{formatCurrency(result.return25yr)}</p></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border p-4 text-center"><p className="text-xs text-muted-foreground">Bill Savings (self-use)</p><p className="text-lg font-bold">{formatCurrency(result.savingsFromSelfUse)}/yr</p></div>
            <div className="rounded-xl border border-border p-4 text-center"><p className="text-xs text-muted-foreground">Export Income</p><p className="text-lg font-bold">{formatCurrency(result.exportIncome)}/yr</p></div>
          </div>
          <p className="text-xs text-muted-foreground">The 25-year figure keeps today's prices, takes off £1,600 for two new inverters and ignores the small yearly drop in panel output. North-facing roofs are not covered, because they are not usually worth fitting.</p>
        </div>
      )}
    </div>
  )
}
