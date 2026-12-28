import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Median kWh a year per kWp from homes on the Feed-in Tariff, average of the last five years, DESNZ. Northern Ireland is our estimate.
const REGIONS: [string, number][] = [
  ['England average', 874], ['North East', 879], ['North West', 841], ['Yorkshire and the Humber', 865], ['East Midlands', 875], ['West Midlands', 864],
  ['East of England', 892], ['London', 795], ['South East', 892], ['South West', 912], ['Wales', 881], ['Scotland', 803], ['Northern Ireland (estimate)', 850],
]
const INVERTER_COST = 800

function calculate(systemSize: number, yieldPerKwp: number, installCost: number, elecRate: number, exportRate: number, selfConsumption: number) {
  const annualGeneration = systemSize * yieldPerKwp
  const selfUsed = annualGeneration * (Math.min(100, Math.max(0, selfConsumption)) / 100)
  const exported = annualGeneration - selfUsed
  const savingsFromSelfUse = selfUsed * (elecRate / 100)
  const exportIncome = exported * (exportRate / 100)
  const annualBenefit = savingsFromSelfUse + exportIncome
  const paybackYears = annualBenefit > 0 ? installCost / annualBenefit : null
  const return25yr = annualBenefit * 25 - installCost - INVERTER_COST

  return { annualGeneration, selfUsed, exported, savingsFromSelfUse, exportIncome, annualBenefit, paybackYears, return25yr }
}

export default function SolarPanelCalculator() {
  const [size, setSize] = useState('4')
  const [region, setRegion] = useState('England average')
  const [roof, setRoof] = useState<'south' | 'eastwest'>('south')
  const [cost, setCost] = useState('7100')
  const [elecRate, setElecRate] = useState('32.69')
  const [exportRate, setExportRate] = useState('12')
  const [selfUse, setSelfUse] = useState('30')

  const sz = parseFloat(size) || 0
  const c = parseFloat(cost.replace(/[£,\s]/g, '')) || 0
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
        <div><label className="block text-sm font-medium mb-2">Installation Cost</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Installation Cost" /></div><p className="text-xs text-muted-foreground mt-1">Median about £1,780 per kW in 2025/26, without a battery</p></div>
        <div><label className="block text-sm font-medium mb-2">Electricity Rate (p/kWh)</label><input type="number" min="0" max="60" step="0.1" value={elecRate} onChange={(e) => setElecRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Electricity Rate (p/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Export Rate (p/kWh)</label><input type="number" min="0" max="30" step="0.1" value={exportRate} onChange={(e) => setExportRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Export Rate (p/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Self-Consumption (%)</label><input type="number" min="0" max="100" value={selfUse} onChange={(e) => setSelfUse(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Self-Consumption (%)" /><p className="text-xs text-muted-foreground mt-1">Without a battery, about 20% if you are out all day and 33% if you are home</p></div>
      </div>

      {sz > 0 && c > 0 && missing && <p className="text-sm text-muted-foreground" role="status">Enter your electricity rate, export rate and self-consumption to see the saving. If you will not be paid for export, enter 0.</p>}
      {sz > 0 && c > 0 && !missing && (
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
          <p className="text-xs text-muted-foreground">The 25-year figure keeps today's prices, takes off £800 for one new inverter and ignores the small yearly drop in panel output. North-facing roofs are not covered, because they are not usually worth fitting.</p>
        </div>
      )}
    </div>
  )
}
