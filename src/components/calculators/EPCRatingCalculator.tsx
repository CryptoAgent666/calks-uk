import { useState } from 'react'
import { formatCurrency } from '@/utils'

// Typical metered use by EPC band, kWh a year: medians for England and Wales in 2024
// (DESNZ, National Energy Efficiency Data-Framework 2026, tables 27c and 28c)
const BAND_KWH: Record<string, { gas: number; elec: number }> = {
  A: { gas: 8354, elec: 2611 },
  B: { gas: 7168, elec: 2297 },
  C: { gas: 8397, elec: 2332 },
  D: { gas: 10503, elec: 2615 },
  E: { gas: 12128, elec: 3022 },
  F: { gas: 12811, elec: 3488 },
  G: { gas: 11118, elec: 3549 },
}
// Ofgem price cap, Direct Debit, GB average. Reset every quarter, as in EnergyBillCalculator.tsx
const CAP_PERIOD = '1 October to 31 December 2026'
const ELEC_UNIT = 26.32 // p/kWh
const ELEC_STANDING = 54.83 // p/day
const GAS_UNIT = 7.97 // p/kWh
const GAS_STANDING = 29.68 // p/day
const EPC_COSTS: Record<string, number> = Object.fromEntries(
  Object.entries(BAND_KWH).map(([band, use]) => [
    band,
    Math.round((use.elec * ELEC_UNIT + use.gas * GAS_UNIT + 365 * (ELEC_STANDING + GAS_STANDING)) / 100),
  ])
)
// Modelled cost at the official heating standard (21C living room, 18C elsewhere), England 2025, adjusted for household size
// (DESNZ fuel poverty supplementary tables 2026, table 3; A to C and F to G are published as groups)
const WARM_COSTS: Record<string, number> = { A: 1818, B: 1818, C: 1818, D: 2258, E: 3011, F: 4037, G: 4037 }

function calculate(current: string, target: string, upgradeCost: number) {
  const currentCost = EPC_COSTS[current] || 0
  const targetCost = EPC_COSTS[target] || 0
  const annualSaving = currentCost - targetCost
  const tenYearSaving = annualSaving * 10
  const paybackYears = annualSaving > 0 && upgradeCost > 0 ? upgradeCost / annualSaving : 0
  const tenYearNet = tenYearSaving - upgradeCost
  const warmGap = (WARM_COSTS[current] || 0) - (WARM_COSTS[target] || 0)
  return { currentCost, targetCost, annualSaving, tenYearSaving, paybackYears, tenYearNet, warmGap }
}

export default function EPCRatingCalculator() {
  const [current, setCurrent] = useState('D')
  const [target, setTarget] = useState('C')
  const [upgrade, setUpgrade] = useState('')

  const upgradeCost = Math.max(0, parseFloat(upgrade) || 0)
  const { annualSaving, tenYearSaving, paybackYears, tenYearNet, warmGap } = calculate(current, target, upgradeCost)
  const bands = ['A','B','C','D','E','F','G']
  // In the meter data A costs more than B or C, and F more than G: a lower bill alone does not make the target an upgrade
  const better = bands.indexOf(target) < bands.indexOf(current)
  const colors: Record<string,string> = { A: 'bg-green-700 text-white', B: 'bg-green-500 text-black', C: 'bg-lime-500 text-black', D: 'bg-yellow-500 text-black', E: 'bg-orange-500 text-black', F: 'bg-orange-700 text-white', G: 'bg-red-700 text-white' }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Current EPC Band</label><select value={current} onChange={(e) => setCurrent(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Current EPC Band">{bands.map(b => <option key={b} value={b}>Band {b} (~£{EPC_COSTS[b].toLocaleString('en-GB')}/yr)</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Target EPC Band</label><select value={target} onChange={(e) => setTarget(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Target EPC Band">{bands.map(b => <option key={b} value={b}>Band {b} (~£{EPC_COSTS[b].toLocaleString('en-GB')}/yr)</option>)}</select></div>
      </div>
      <div><label className="block text-sm font-medium mb-2">Upgrade cost (£, optional)</label><input type="number" min="0" step="100" value={upgrade} placeholder="e.g. 5000" onChange={(e) => setUpgrade(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Upgrade cost (£, optional)" /></div>
      <div className="flex gap-1 justify-center">{bands.map(b => <div key={b} className={`${colors[b]} text-sm font-bold w-10 h-10 rounded flex items-center justify-center ${b === current ? 'ring-2 ring-foreground ring-offset-2 ring-offset-background' : 'scale-[0.85]'}`}>{b}</div>)}</div>
      {better && annualSaving > 0 && (
        <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center animate-fade-in-up">
          <p className="text-sm text-muted-foreground">Typical bill in Band {target} compared with Band {current}</p>
          <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(annualSaving)} less a year</p>
          <p className="text-sm text-muted-foreground mt-1">Over 10 years: {formatCurrency(tenYearSaving)}</p>
          {upgradeCost > 0 && (
            <p className="text-sm text-muted-foreground mt-1">Payback on a {formatCurrency(upgradeCost)} upgrade: {paybackYears.toFixed(1)} years &middot; after 10 years: {formatCurrency(Math.abs(tenYearNet))} {tenYearNet < 0 ? 'short of the cost' : 'ahead'}</p>
          )}
          {warmGap > 0 && (
            <p className="text-sm text-muted-foreground mt-3">If you heat the home to the official standard (21°C in the living room, 18°C elsewhere), government modelling for England in 2025 puts the gap at about {formatCurrency(warmGap)} a year{upgradeCost > 0 ? `, a payback of ${(upgradeCost / warmGap).toFixed(1)} years` : ''}.</p>
          )}
        </div>
      )}
      {annualSaving !== 0 && !(better && annualSaving > 0) && (
        <div className="rounded-xl border border-border p-4 text-center text-sm text-muted-foreground animate-fade-in-up">A typical Band {target} home pays about {formatCurrency(Math.abs(annualSaving))} {annualSaving > 0 ? 'less' : 'more'} a year than a typical Band {current} home{better || annualSaving > 0
          ? `, although Band ${target} is the ${better ? 'better' : 'lower'} rating. These are different homes, not one home before and after work, so this does not show what a change of band would do to your own bill.`
          : '.'}{!better && warmGap < 0 ? ` At the official heating standard (21°C in the living room, 18°C elsewhere) government modelling for England puts the gap at about ${formatCurrency(-warmGap)}.` : ''}{!better && upgradeCost > 0 ? ' To see a payback, pick a target band that is better than your current one.' : ''}</div>
      )}
      {annualSaving === 0 && (
        <div className="rounded-xl border border-border p-4 text-center text-sm text-muted-foreground animate-fade-in-up">Same band selected: pick another band to compare.</div>
      )}
      <p className="text-xs text-muted-foreground">Band costs are typical metered gas and electricity use in England and Wales (2024, official NEED figures) at the Ofgem price cap for {CAP_PERIOD}, Direct Debit. The gas figures cover homes with a gas supply and the electricity figures all homes. Almost half of Band F and G homes have no gas reading in the data, so the totals are a rough guide there. Homes in each band differ in size and heating, and people in colder homes often heat them less, so your own upgrade can save more or less. The EPC for a home prints its own estimate.</p>
    </div>
  )
}
