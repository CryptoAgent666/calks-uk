import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type InsulationType = 'loft' | 'topup' | 'cavity' | 'solidInternal' | 'solidExternal' | 'floor' | 'draught'
type Nation = 'gb' | 'ni'

// Energy Saving Trust figures for a typical three-bedroom semi, read December 2026: [installed cost, saving a year].
// The floor cost is the middle of its £1,400 to £3,200 range. Solid wall, floor and draught-proofing costs are not split by nation.
const INSULATION: Record<InsulationType, { name: string; description: string; gb: [number, number]; ni: [number, number] }> = {
  loft: { name: 'Loft, from nothing to 270mm', description: 'No insulation there now', gb: [750, 190], ni: [1100, 240] },
  topup: { name: 'Loft top-up, 120mm to 270mm', description: 'Some insulation there already', gb: [600, 17], ni: [750, 20] },
  cavity: { name: 'Cavity wall insulation', description: 'Unfilled cavity walls', gb: [2200, 200], ni: [1000, 260] },
  solidInternal: { name: 'Solid wall, internal', description: 'Boards on the inside', gb: [12000, 280], ni: [12000, 350] },
  solidExternal: { name: 'Solid wall, external', description: 'Render or cladding outside', gb: [15000, 280], ni: [15000, 350] },
  floor: { name: 'Suspended timber floor', description: 'Insulation between the joists', gb: [2300, 55], ni: [2300, 70] },
  draught: { name: 'Draught-proofing', description: 'Windows and doors, professional job', gb: [250, 55], ni: [250, 70] },
}

// Fuel price behind the savings above: gas in Great Britain, heating oil in Northern Ireland.
const BASE_FUEL_P: Record<Nation, number> = { gb: 6.5, ni: 8 }

function calculate(type: InsulationType, nation: Nation, cost: number, fuelP: number) {
  const annualSaving = INSULATION[type][nation][1] * (fuelP / BASE_FUEL_P[nation])
  const payback = annualSaving > 0 && cost > 0 ? cost / annualSaving : null
  return { annualSaving, payback, saving10yr: annualSaving * 10 - cost }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const toNumber = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

export default function InsulationCalculator() {
  const [type, setType] = useState<InsulationType>('loft')
  const [nation, setNation] = useState<Nation>('gb')
  const [cost, setCost] = useState('750')
  const [fuel, setFuel] = useState('6.5')

  const choose = (t: InsulationType, n: Nation) => {
    if (n !== nation) setFuel(String(BASE_FUEL_P[n]))
    setType(t)
    setNation(n)
    setCost(String(INSULATION[t][n][0]))
  }

  const c = toNumber(cost)
  const result = useMemo(() => calculate(type, nation, c, toNumber(fuel)), [type, nation, c, fuel])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Where you live">
        {([['gb', 'England, Scotland or Wales'], ['ni', 'Northern Ireland']] as [Nation, string][]).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={nation === k} onClick={() => choose(type, k)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${nation === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{label}</button>
        ))}
      </div>
      <div>
        <p className="block text-sm font-medium mb-2">Insulation Type</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(Object.entries(INSULATION) as [InsulationType, typeof INSULATION[InsulationType]][]).map(([k, v]) => (
            <button key={k} type="button" aria-pressed={type === k} onClick={() => choose(k, nation)} className={`px-4 py-3 rounded-xl text-sm text-left border transition-colors ${type === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>
              <div className="font-medium">{v.name}</div>
              <div className={`text-xs ${type === k ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{v.description}</div>
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="insulation-cost" className="block text-sm font-medium mb-2">Installed cost (£)</label>
          <input id="insulation-cost" type="text" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} className={inputClass} />
          <p className="text-xs text-muted-foreground mt-1">Typical for a three-bedroom semi. Put in your own quote if you have one.</p>
        </div>
        <div>
          <label htmlFor="insulation-fuel" className="block text-sm font-medium mb-2">Heating fuel price (p/kWh)</label>
          <input id="insulation-fuel" type="text" inputMode="decimal" value={fuel} onChange={(e) => setFuel(e.target.value)} className={inputClass} />
          <p className="text-xs text-muted-foreground mt-1">Starts at the {nation === 'gb' ? '6.5p for gas' : '8p for heating oil'} the Energy Saving Trust used. Change it to the unit rate on your bill.{nation === 'gb' ? ' The price cap for gas is 7.97p until 31 December 2026, then 10.96p until 31 March 2027.' : ''}</p>
        </div>
      </div>

      {toNumber(fuel) <= 0 ? <p className="text-sm text-muted-foreground">Enter your heating fuel price to see the saving.</p> :
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fade-in-up">
        <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Saving a Year</p><p className="text-xl font-bold text-green-700 dark:text-green-400">{formatCurrency(result.annualSaving)}</p></div>
        <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Payback</p><p className="text-lg font-bold">{!/\d/.test(cost) ? 'Enter the cost' : result.payback === null ? 'n/a' : `${result.payback.toFixed(1)} years`}</p></div>
        <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Net After 10 Years</p><p className={`text-lg font-bold ${!/\d/.test(cost) ? '' : result.saving10yr >= 0 ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{!/\d/.test(cost) ? 'Enter the cost' : formatCurrency(result.saving10yr)}</p></div>
      </div>}
      <p className="text-xs text-muted-foreground">Savings are for a typical three-bedroom semi with a normal heating pattern. A flat or mid-terrace saves less, a detached house more.</p>
    </div>
  )
}
