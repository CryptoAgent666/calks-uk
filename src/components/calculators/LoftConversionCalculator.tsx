import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Costs: Checkatrade loft conversion price guide, 30 m² loft, table last updated March 2026.
// Extras of 10-15% (drawings, structural calculations, finishes) are from the same guide.
// The value uplift is the reader's assumption. It starts at Nationwide's figure for a bedroom alone, because
// the budget has no bathroom in it unless the en-suite box is ticked.
// Planning: GPDO 2015 Sch 2 Pt 1, Class B (roof enlargement) and Class C (roof lights), England.
type ConversionType = 'velux' | 'dormer' | 'hip_to_gable' | 'mansard'
const TYPES: Record<ConversionType, { name: string; typical: number; costRange: [number, number]; planningNeeded: boolean; planning: string }> = {
  velux: { name: 'Velux / Rooflight', typical: 27_500, costRange: [22_500, 30_000], planningNeeded: false, planning: 'Roof lights are usually Permitted Development: no more than 0.15 m proud of the roof slope, no higher than the original roof, and side-slope windows obscure-glazed and fixed unless the opening part is over 1.7 m above the floor.' },
  dormer: { name: 'Dormer', typical: 50_000, costRange: [40_000, 60_000], planningNeeded: false, planning: 'Usually Permitted Development, side dormers included, if the extra roof space is within 40 m³ (terrace) or 50 m³ (other houses), nothing goes beyond a front roof slope facing a highway and the house is not on Article 2(3) land such as a conservation area.' },
  hip_to_gable: { name: 'Hip-to-Gable + Dormer', typical: 60_000, costRange: [50_000, 70_000], planningNeeded: false, planning: 'Usually Permitted Development if the extra roof space is within 40 m³ (terrace) or 50 m³ (other houses), nothing goes beyond a front roof slope facing a highway and the house is not on Article 2(3) land such as a conservation area.' },
  mansard: { name: 'Mansard', typical: 65_000, costRange: [50_000, 80_000], planningNeeded: true, planning: 'Planning permission is usually required.' },
}
const EXTRAS_LOW = 0.10
const EXTRAS_HIGH = 0.15
const EN_SUITE: [number, number] = [4_000, 10_000] // Checkatrade, June 2026, on top of the conversion
// Nationwide, October 2025, semi-detached house: an extra 13 m² double bedroom, and the most that a large
// double bedroom with a bathroom (28 m²) adds to a three-bedroom house with one bathroom
const GAINS = [
  { pct: '10', enSuite: false, label: 'Fourth bedroom, 10%' },
  { pct: '14', enSuite: false, label: 'Third bedroom, 14%' },
  { pct: '24', enSuite: true, label: 'Bedroom and bathroom, up to 24%' },
]

function calculate(type: ConversionType, propertyValue: number, upliftPct: number, enSuite: boolean) {
  const info = TYPES[type]
  const budgetLow = info.typical * (1 + EXTRAS_LOW) + (enSuite ? EN_SUITE[0] : 0)
  const budgetHigh = info.typical * (1 + EXTRAS_HIGH) + (enSuite ? EN_SUITE[1] : 0)
  const valueAdded = propertyValue * (upliftPct / 100)
  // Measured against the top of the budget, so the return is not flattered by leaving extras out
  const roi = budgetHigh > 0 ? ((valueAdded - budgetHigh) / budgetHigh) * 100 : 0
  const profitable = valueAdded > budgetHigh

  return { info, budgetLow, budgetHigh, valueAdded, roi, profitable }
}

export default function LoftConversionCalculator() {
  const [type, setType] = useState<ConversionType>('dormer')
  const [value, setValue] = useState('350000')
  const [uplift, setUplift] = useState(GAINS[0].pct)
  const [enSuite, setEnSuite] = useState(false)

  const v = parseFloat(value.replace(/[£,\s]/g, '')) || 0
  const u = Math.max(0, parseFloat(uplift) || 0)
  const hasValue = v > 0 && parseFloat(uplift) >= 0 // a blank box is not 0%
  const result = useMemo(() => calculate(type, v, u, enSuite), [type, v, u, enSuite])

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium mb-2">Conversion Type</label>
        <div className="grid grid-cols-2 gap-2">
          {(Object.entries(TYPES) as [ConversionType, typeof TYPES[ConversionType]][]).map(([k, v]) => (
            <button aria-pressed={type === k} key={k} onClick={() => setType(k)} className={`px-4 py-3 rounded-xl text-sm text-left border transition-colors ${type === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>
              <div className="font-medium">{v.name}</div>
              <div className={`text-xs ${type === k ? 'text-primary-foreground' : 'text-muted-foreground'}`}>£{(v.costRange[0]/1000).toFixed(1).replace('.0', '')}K–£{(v.costRange[1]/1000).toFixed(0)}K{v.planningNeeded ? ' • Planning usually req.' : ' • Permitted dev. within limits'}</div>
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Current Property Value</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Property Value" /></div></div>
        <div>
          <label className="block text-sm font-medium mb-2">Value Uplift You Assume (%)</label>
          <input type="number" min="0" max="100" value={uplift} onChange={(e) => setUplift(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Value Uplift You Assume (%)" />
          <p className="text-xs text-muted-foreground mt-1">An assumption, not a valuation, so ask a local agent.</p>
        </div>
      </div>
      <div>
        <p className="text-sm font-medium mb-2">What Nationwide Found (2025, semi-detached)</p>
        <div className="flex flex-wrap gap-2">
          {GAINS.map((g) => (
            <button aria-pressed={uplift === g.pct && enSuite === g.enSuite} key={g.pct} onClick={() => { setUplift(g.pct); setEnSuite(g.enSuite) }} className={`px-3 py-2 rounded-xl text-sm border transition-colors ${uplift === g.pct && enSuite === g.enSuite ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{g.label}</button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">Detached houses gained 3 points more for a bedroom. The 24% is the most for a three-bedroom house with one bathroom.</p>
        <label className="flex items-center gap-3 cursor-pointer mt-3"><input type="checkbox" checked={enSuite} onChange={(e) => setEnSuite(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Add an en-suite (£4,000 to £10,000)</span></label>
      </div>

      <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Typical Cost</p><p className="text-xl font-bold text-destructive">{formatCurrency(result.info.typical)}</p><p className="text-xs text-muted-foreground">{formatCurrency(result.info.costRange[0])}–{formatCurrency(result.info.costRange[1])}</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Value Added</p><p className="text-xl font-bold text-green-700 dark:text-green-400">{hasValue ? formatCurrency(result.valueAdded) : '-'}</p><p className="text-xs text-muted-foreground">{hasValue ? `+${u}% assumed` : v > 0 ? 'Enter an uplift' : 'Enter the property value'}</p></div>
            <div className={`rounded-xl p-4 text-center ${!hasValue ? 'bg-muted/50' : result.profitable ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">ROI</p><p className={`text-xl font-bold ${!hasValue ? '' : result.profitable ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{hasValue ? `${result.roi.toFixed(0)}%` : '-'}</p><p className="text-xs text-muted-foreground">after 15% extras{enSuite ? ' and en-suite' : ''}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">New Value</p><p className="text-lg font-bold">{hasValue ? formatCurrency(v + result.valueAdded) : '-'}</p></div>
          </div>
          {v > 0 && <p className="text-sm">To add as much as the top of the budget costs, the loft has to raise the value by <strong>{(result.budgetHigh / v * 100).toFixed(1)}%</strong>.</p>}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            <p>Budget with extras such as drawings, structural calculations and finishes, at 10% to 15%{enSuite ? ', and an en-suite' : ''}: {formatCurrency(result.budgetLow)} to {formatCurrency(result.budgetHigh)}. Costs are Checkatrade's averages for a 30 m² loft (March 2026).</p>
            <p>{result.info.planning} These are the rules for England. Wales, Scotland and Northern Ireland set different limits, described below; in Scotland a dormer wider than half the roof needs planning permission.</p>
            <p>Building Regulations approval is always needed (in Scotland, a building warrant before work starts). In England and Wales, work on a wall you share with a neighbour needs notice under the Party Wall Act.</p>
          </div>
      </div>
    </div>
  )
}
