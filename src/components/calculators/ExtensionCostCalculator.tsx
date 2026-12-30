import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Rates per m² of total floor area, before VAT. Checkatrade house extension cost guide, table last
// updated December 2026: £1,800-£3,000 per m² for single-storey and side extensions, and £108,000-£180,000
// for a 60 m² two-storey, average £2,400 per m² (used here for a wrap-around). Double-storey: £1,900 is the
// average for standard quality in its double-storey guide, August 2026 (£1,650-£2,150). BestBuilders' wrap-around
// rates include VAT, so they must not be used here. Kitchen and bathroom sit in Checkatrade's
// add-on ranges (£15k-£35k and £5.5k-£9k, December 2026).
// Fees and contingency: BestBuilders extension cost per m² guide, 2026: fees commonly 8-15% of build
// cost, contingency 10-15% for a straightforward extension.
// The value uplift is the reader's assumption: Checkatrade (December 2026)
// quotes Nationwide: about 6% for a bathroom, 12% for a double bedroom, 23% for one with an en-suite.
const PROFESSIONAL_FEES = 0.12
const CONTINGENCY = 0.10
const VAT_OPTIONS: Record<string, { rate: number; label: string }> = {
  standard: { rate: 0.2, label: '20% (most extensions)' },
  empty: { rate: 0.05, label: '5% (home empty 2 years or more)' },
  none: { rate: 0, label: 'None (builder not registered)' },
}
// Householder fee to extend one house, and the deepest single-storey rear extension allowed without applying.
// England: SI 2026/1192, in force 8 December 2026 (up 3.5% on 1 April 2027). Wales: fees from 1 December 2025
// (£630 from 1 April 2027). Scotland: planning circular 1/2026. Northern Ireland: Fees Regulations as amended 2025.
type Nation = 'england' | 'wales' | 'scotland' | 'ni'
const NATIONS: Record<Nation, { name: string; fee: number; rule: string; double: string; side: string; wrap: string; approval: string }> = {
  england: { name: 'England', fee: 575, rule: 'A single-storey rear extension can go 4 m back on a detached house or 3 m on any other without a planning application, or 8 m and 6 m with prior approval (£310).',
    double: 'A rear extension of more than one storey can go 3 m back without a planning application, if it stays at least 7 m from the boundary behind the house.',
    side: 'A side extension needs no planning application if it is single storey, no more than 4 m high and no wider than half the original house. A side return that fills the corner beside a rear projection must also keep to the rear limit: 4 m back on a detached house or 3 m on any other, or 8 m and 6 m with prior approval (£310).',
    wrap: 'The side and rear limits both apply: single storey, no more than 4 m high, 4 m back on a detached house or 3 m on any other (8 m and 6 m with prior approval, £310), and no wider in total than half the original house. One that runs across the whole rear needs a planning application.',
    approval: 'The work needs building regulations approval.' },
  wales: { name: 'Wales', fee: 585, rule: 'A single-storey rear extension can go 4 m back without a planning application.',
    double: 'A rear extension of more than one storey can go 4 m back at ground level and 3 m above without a planning application, if it stays at least 10.5 m from the rear boundary.',
    side: 'A single-storey side extension needs no planning application if it is no more than 4 m high and makes the house no more than 50% wider than the original.',
    wrap: 'The side and rear limits both apply: single storey, no more than 4 m high, 4 m back, and the house no more than 50% wider than the original.',
    approval: 'The work needs building regulations approval.' },
  scotland: { name: 'Scotland', fee: 371, rule: 'Within 1 m of a boundary, a single-storey extension can go 3 m back on a terraced house or 4 m on any other without a planning application.',
    double: 'An extension of more than one storey needs a planning application unless every part is at least 10 m from the boundaries.',
    side: 'A single-storey side extension needs no planning application if it is no more than 4 m high, with eaves up to 3 m, and no larger in footprint than the original house.',
    wrap: 'A single-storey wrap-around can be up to 4 m high, with eaves up to 3 m, and no larger in footprint than the original house. Within 1 m of a boundary it can go 3 m back on a terraced house or 4 m on any other without a planning application.',
    approval: 'You must have a building warrant before work starts: starting without one is an offence.' },
  ni: { name: 'Northern Ireland', fee: 347, rule: 'A single-storey rear extension can go 4 m back on a detached house or 3 m on any other without a planning application.',
    double: 'A rear extension of more than one storey can go 3 m back without a planning application, if it stays at least 7 m from the boundary behind the house.',
    side: 'A side extension needs no planning application if it is single storey, no more than 4 m high and no wider than half the original house.',
    wrap: 'The side and rear limits both apply: single storey, no more than 4 m high, 4 m back on a detached house or 3 m on any other, and no wider in total than half the original house. One that runs across the whole rear needs a planning application.',
    approval: 'The work needs building control approval from the council.' },
}
const RULE_FOR = { single_rear: 'rule', double_rear: 'double', side: 'side', wrap_around: 'wrap' } as const
const DEFAULT_UPLIFT = '8'
const PUBLISHED_RANGE = [1_800, 3_000] // Checkatrade, December 2026, per m² before VAT

type ExtType = 'single_rear' | 'double_rear' | 'side' | 'wrap_around'
const EXT_TYPES: Record<ExtType, { name: string; costPerSqm: number; description: string }> = {
  single_rear: { name: 'Single-Storey Rear', costPerSqm: 2200, description: 'Kitchen/dining extension' },
  double_rear: { name: 'Double-Storey Rear', costPerSqm: 1900, description: 'Ground + first floor' },
  side: { name: 'Side Return', costPerSqm: 2500, description: 'Infill side passage' },
  wrap_around: { name: 'Wrap-Around', costPerSqm: 2400, description: 'Side + rear combined' },
}

function calculate(type: ExtType, sqm: number, propertyValue: number, hasKitchen: boolean, hasBathroom: boolean, upliftPct: number, vatRate: number, planningFee: number, costPerSqm = EXT_TYPES[type].costPerSqm) {
  const info = EXT_TYPES[type]
  const baseCost = sqm * costPerSqm
  const kitchenCost = hasKitchen ? 15_000 : 0
  const bathroomCost = hasBathroom ? 8_000 : 0
  const professionalFees = baseCost * PROFESSIONAL_FEES // architect, structural engineer, building regs
  const contingency = baseCost * CONTINGENCY
  const subtotal = baseCost + kitchenCost + bathroomCost + professionalFees + contingency
  // Fees carry 20% whatever the rate on the work: VAT Notice 708, paragraph 8.4
  const feeVat = professionalFees * 0.2
  const workVat = (subtotal - professionalFees) * vatRate
  const vat = workVat + feeVat
  const totalCost = subtotal + vat + planningFee // the council's fee carries no VAT

  const valueAdded = propertyValue * (upliftPct / 100)
  const roi = totalCost > 0 ? ((valueAdded - totalCost) / totalCost) * 100 : 0

  return { baseCost, kitchenCost, bathroomCost, professionalFees, contingency, subtotal, vat, workVat, feeVat, totalCost, valueAdded, roi, info }
}

export default function ExtensionCostCalculator() {
  const [type, setType] = useState<ExtType>('single_rear')
  const [sqm, setSqm] = useState('20')
  const [value, setValue] = useState('350000')
  const [kitchen, setKitchen] = useState(true)
  const [bathroom, setBathroom] = useState(false)
  const [uplift, setUplift] = useState(DEFAULT_UPLIFT)
  const [vatKey, setVatKey] = useState('standard')
  const [nation, setNation] = useState<Nation>('england')
  const [needsPlanning, setNeedsPlanning] = useState(false)

  const s = Math.max(0, parseFloat(sqm.replace(/[,\s]/g, '')) || 0)
  const v = parseFloat(value.replace(/[£,\s]/g, '')) || 0
  const u = Math.max(0, parseFloat(uplift) || 0)
  const vatRate = VAT_OPTIONS[vatKey].rate
  const planningFee = needsPlanning ? NATIONS[nation].fee : 0
  const result = useMemo(() => calculate(type, s, v, kitchen, bathroom, u, vatRate, planningFee), [type, s, v, kitchen, bathroom, u, vatRate, planningFee])
  // The same extension at both ends of the published range, to the nearest £1,000
  const [low, high] = PUBLISHED_RANGE.map((rate) => Math.round(calculate(type, s, v, kitchen, bathroom, u, vatRate, planningFee, rate).totalCost / 1000) * 1000)
  const selectClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {(Object.entries(EXT_TYPES) as [ExtType, typeof EXT_TYPES[ExtType]][]).map(([k, v]) => (
          <button aria-pressed={type === k} key={k} onClick={() => setType(k)} className={`px-4 py-3 rounded-xl text-sm text-left border transition-colors ${type === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>
            <div className="font-medium">{v.name}</div>
            <div className={`text-xs ${type === k ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{v.description} • ~£{v.costPerSqm}/m²</div>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Total Floor Area (m²)</label><input type="number" min="5" max="60" value={sqm} onChange={(e) => setSqm(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Total Floor Area (m²)" /><p className="text-xs text-muted-foreground mt-1">Add both storeys: a double-storey 4 m × 5 m is 40 m².</p></div>
        <div><label className="block text-sm font-medium mb-2">Current Property Value</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Property Value" /></div></div>
        <div>
          <label className="block text-sm font-medium mb-2">Value Uplift You Assume (%)</label>
          <input type="number" min="0" max="100" value={uplift} onChange={(e) => setUplift(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Value uplift you assume (%)" />
          <p className="text-xs text-muted-foreground mt-1">An assumption, not a valuation. Nationwide research quoted by Checkatrade gives about 6% for an extra bathroom, 12% for a double bedroom and 23% for one with an en-suite. Ask a local agent.</p>
        </div>
      </div>
      <div className="space-y-2">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={kitchen} onChange={(e) => setKitchen(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">New kitchen (+~£15K)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={bathroom} onChange={(e) => setBathroom(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">New bathroom (+~£8K)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={needsPlanning} onChange={(e) => setNeedsPlanning(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Needs a planning application (+{formatCurrency(NATIONS[nation].fee)} fee)</span></label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Where is the house?</label><select value={nation} onChange={(e) => setNation(e.target.value as Nation)} className={selectClass} aria-label="Where is the house?">{(Object.keys(NATIONS) as Nation[]).map((k) => <option key={k} value={k}>{NATIONS[k].name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">VAT on the work</label><select value={vatKey} onChange={(e) => setVatKey(e.target.value)} className={selectClass} aria-label="VAT on the work">{Object.entries(VAT_OPTIONS).map(([k, o]) => <option key={k} value={k}>{o.label}</option>)}</select></div>
      </div>

      {s > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-destructive/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Estimated Total Cost</p>
            <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(result.totalCost)}</p>
            <p className="text-sm text-muted-foreground mt-1">About {formatCurrency(low)} to {formatCurrency(high)} at Checkatrade's range of £1,800 to £3,000 per m²</p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Build ({s}m² x £{result.info.costPerSqm})</td><td className="text-right tabular-nums">{formatCurrency(result.baseCost)}</td></tr>
              {result.kitchenCost > 0 && <tr className="border-b border-border/50"><td className="py-2">Kitchen</td><td className="text-right tabular-nums">{formatCurrency(result.kitchenCost)}</td></tr>}
              {result.bathroomCost > 0 && <tr className="border-b border-border/50"><td className="py-2">Bathroom</td><td className="text-right tabular-nums">{formatCurrency(result.bathroomCost)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2">Professional Fees (~12% of build)</td><td className="text-right tabular-nums">{formatCurrency(result.professionalFees)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Contingency (10% of build)</td><td className="text-right tabular-nums">{formatCurrency(result.contingency)}</td></tr>
              {vatRate === 0.2 ? <tr className="border-b border-border/50"><td className="py-2">VAT at 20%</td><td className="text-right tabular-nums">{formatCurrency(result.vat)}</td></tr> : <>
                {result.workVat > 0 && <tr className="border-b border-border/50"><td className="py-2">VAT at {vatRate * 100}% on the building work</td><td className="text-right tabular-nums">{formatCurrency(result.workVat)}</td></tr>}
                <tr className="border-b border-border/50"><td className="py-2">VAT at 20% on professional fees</td><td className="text-right tabular-nums">{formatCurrency(result.feeVat)}</td></tr>
              </>}
              {planningFee > 0 && <tr className="border-b border-border/50"><td className="py-2">Planning application fee, {NATIONS[nation].name}</td><td className="text-right tabular-nums">{formatCurrency(planningFee)}</td></tr>}
              <tr className="font-semibold"><td className="py-2">Total including VAT</td><td className="text-right tabular-nums">{formatCurrency(result.totalCost)}</td></tr>
            </tbody>
          </table>
          {v > 0 && uplift.trim() !== '' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Value Added at {u}%</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(result.valueAdded)}</p></div>
              <div className={`rounded-xl p-4 text-center ${result.roi > 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">ROI</p><p className={`text-lg font-bold ${result.roi > 0 ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{result.roi.toFixed(0)}%</p></div>
            </div>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Rates are guides before VAT, with no regional adjustment. Checkatrade's range for house extensions is £1,800 to £3,000 per m², £2,400 on average (December 2026), and its double-storey guide averages £1,900 for standard quality (August 2026). Get quotes before relying on these.</p>
            <p className="mt-2"><strong className="text-foreground">{NATIONS[nation].name}:</strong> {NATIONS[nation][RULE_FOR[type]]} {NATIONS[nation].approval} These limits have other conditions and do not cover flats, listed buildings or conservation areas in the same way, so check with the council.</p>
          </div>
        </div>
      )}
    </div>
  )
}
