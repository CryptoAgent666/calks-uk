import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Ofgem price cap 1 Jan–31 Mar 2027, Direct Debit, GB average — pence per kWh + daily standing charge.
// Electricity carries no VAT 1 Oct 2026–1 Jul 2027 (extended at Budget 2026); gas includes 5% VAT. Reset every quarter.
const ELEC_UNIT = 32.69 // p/kWh
const ELEC_STANDING = 54.77 // p/day
const GAS_UNIT = 10.96 // p/kWh
const GAS_STANDING = 29.65 // p/day

// hasGas = false: no gas supply (all-electric home), so no gas units and no gas standing charge.
// A home with a gas meter but zero use still pays the gas standing charge.
const CAP_RATES = { elecUnit: ELEC_UNIT, elecStanding: ELEC_STANDING, gasUnit: GAS_UNIT, gasStanding: GAS_STANDING }

type Rates = typeof CAP_RATES
// The same quarter's cap for the other two ways to pay (Ofgem, GB average)
type Pay = 'dd' | 'prepay' | 'bill'
const CAP: Record<Pay, Rates> = {
  dd: CAP_RATES,
  prepay: { elecUnit: 31.7, elecStanding: 54.77, gasUnit: 10.6, gasStanding: 29.65 },
  bill: { elecUnit: 34.52, elecStanding: 63.37, gasUnit: 11.55, gasStanding: 37.38 },
}
const PAY_LABEL: Record<Pay, string> = { dd: 'Direct Debit', prepay: 'Prepayment meter', bill: 'When the bill arrives' }

function calculate(elecKwh: number, gasKwh: number, hasGas = true, rates: Rates = CAP_RATES) {
  const elecStanding = rates.elecStanding * 365 / 100
  const gasStanding = hasGas ? rates.gasStanding * 365 / 100 : 0
  const elecCost = (elecKwh * rates.elecUnit / 100) + elecStanding
  const gasCost = hasGas ? (gasKwh * rates.gasUnit / 100) + gasStanding : 0
  const totalAnnual = elecCost + gasCost

  return {
    elecCost, gasCost, totalAnnual,
    monthlyTotal: totalAnnual / 12,
    dailyTotal: totalAnnual / 365,
    elecStanding,
    gasStanding,
  }
}

export default function EnergyBillCalculator() {
  const [elec, setElec] = useState('2500')
  const [gas, setGas] = useState('9500')
  const [noGas, setNoGas] = useState(false)
  const [ownRates, setOwnRates] = useState(false)
  const [pay, setPay] = useState<Pay>('dd')
  const cap = CAP[pay]
  // Own rates start from the cap for the chosen way to pay; only boxes the reader has changed are stored
  const [own, setOwn] = useState<Partial<Record<keyof Rates, string>>>({})
  const rateText = (key: keyof Rates) => own[key] ?? String(cap[key])

  const e = Math.max(0, parseFloat(elec) || 0)
  const g = Math.max(0, parseFloat(gas) || 0)
  const result = useMemo(() => {
    const num = (key: keyof Rates) => Math.max(0, parseFloat(own[key] ?? String(cap[key])) || 0)
    const used = ownRates
      ? { elecUnit: num('elecUnit'), elecStanding: num('elecStanding'), gasUnit: num('gasUnit'), gasStanding: num('gasStanding') }
      : cap
    return calculate(e, g, !noGas, used)
  }, [e, g, noGas, ownRates, own, cap])
  const rateFields: [keyof Rates, string][] = [
    ['elecUnit', 'Electricity (p/kWh)'], ['elecStanding', 'Electricity standing (p/day)'],
    ...(noGas ? [] : [['gasUnit', 'Gas (p/kWh)'], ['gasStanding', 'Gas standing (p/day)']] as [keyof Rates, string][]),
  ]
  // A blank rate is not 0p: ask for it. A typed 0 is fine (a tariff with no standing charge)
  const blankRate = ownRates && rateFields.some(([key]) => rateText(key).trim() === '')
  const blankUse = elec.trim() === '' || (!noGas && gas.trim() === '')

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Annual Electricity Usage (kWh)</label>
          <input type="number" min="0" value={elec} onChange={(e) => setElec(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Electricity Usage (kWh)" />
          <p className="text-xs text-muted-foreground mt-1">Ofgem typical: 2,500 kWh/year</p>
        </div>
        {!noGas && (
          <div>
            <label className="block text-sm font-medium mb-2">Annual Gas Usage (kWh)</label>
            <input type="number" min="0" value={gas} onChange={(e) => setGas(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Gas Usage (kWh)" />
            <p className="text-xs text-muted-foreground mt-1">Ofgem typical: 9,500 kWh/year. Use the kWh on your bill: a gas meter counts cubic metres or cubic feet.</p>
          </div>
        )}
      </div>

      <div>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={noGas} onChange={(e) => setNoGas(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">No gas supply (electricity only)</span></label>
        <p className="text-xs text-muted-foreground mt-1">Tick only if the home has no gas meter. With a gas meter the standing charge applies even if you use no gas.</p>
      </div>

      <div>
        <p className="block text-sm font-medium mb-2">How you pay</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="How you pay">
          {(Object.keys(PAY_LABEL) as Pay[]).map((p) => (
            <button key={p} type="button" aria-pressed={pay === p} onClick={() => setPay(p)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${pay === p ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{PAY_LABEL[p]}</button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-1">The price cap has a different level for each. These are averages for Great Britain, and each region has its own.</p>
      </div>

      <div>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={ownRates} onChange={(e) => setOwnRates(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Use the rates on my bill</span></label>
        <p className="text-xs text-muted-foreground mt-1">For a fixed tariff, Northern Ireland or a heat network. The Ofgem cap covers default tariffs in England, Scotland and Wales only.</p>
        {ownRates && (
          <div className={`grid grid-cols-2 gap-3 mt-3 ${noGas ? '' : 'sm:grid-cols-4'}`}>
            {rateFields.map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs font-medium mb-1">{label}</label>
                <input type="number" min="0" step="0.01" value={rateText(key)} onChange={(e) => setOwn({ ...own, [key]: e.target.value })} className="w-full rounded-xl border border-input bg-background px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={label} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4 animate-fade-in-up">
        {blankUse ? (
          <div className="rounded-xl border border-border p-4 text-center text-sm">Enter your {noGas ? 'electricity use' : 'electricity and gas use'} for the year to see the total. If you used none, enter 0.</div>
        ) : blankRate ? (
          <div className="rounded-xl border border-border p-4 text-center text-sm">Fill in every rate from your bill to see the total. If your tariff has no standing charge, enter 0.</div>
        ) : (<>
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Estimated Annual Energy Bill</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalAnnual)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyTotal)}/month &middot; {formatCurrency(result.dailyTotal)}/day</p>
        </div>

        <div className={`grid gap-3 ${noGas ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div className="rounded-xl bg-yellow-100 dark:bg-yellow-950 p-4 text-center">
            <p className="text-xs text-muted-foreground">Electricity</p>
            <p className="text-lg font-bold text-yellow-700 dark:text-yellow-400">{formatCurrency(result.elecCost)}/yr</p>
            <p className="text-xs text-muted-foreground mt-1">of which standing charge {formatCurrency(result.elecStanding)}</p>
          </div>
          {!noGas && (
            <div className="rounded-xl bg-blue-100 dark:bg-blue-950 p-4 text-center">
              <p className="text-xs text-muted-foreground">Gas</p>
              <p className="text-lg font-bold text-blue-700 dark:text-blue-400">{formatCurrency(result.gasCost)}/yr</p>
              <p className="text-xs text-muted-foreground mt-1">of which standing charge {formatCurrency(result.gasStanding)}</p>
            </div>
          )}
        </div>

        </>)}

        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          {ownRates && !blankRate && !blankUse && <p>The result uses your own rates. For comparison:</p>}
          <p className="font-medium text-foreground">Ofgem price cap rates, 1 January to 31 March 2027 ({PAY_LABEL[pay]}, GB average):</p>
          <p>Electricity: {cap.elecUnit.toFixed(2)}p/kWh + {cap.elecStanding.toFixed(2)}p/day standing charge</p>
          {!noGas && <p>Gas: {cap.gasUnit.toFixed(2)}p/kWh + {cap.gasStanding.toFixed(2)}p/day standing charge</p>}
          <p className="text-xs">No VAT on electricity in Great Britain from 1 October 2026 to 30 June 2027; gas rates include 5% VAT.</p>
          <p className="text-xs">Not deducted here: the £150 Warm Home Discount, and the one-off £100 energy payment for homes in council tax bands A to D in England, Wales and Scotland. Wales and Scotland also include higher bands on Council Tax Reduction.</p>
        </div>
      </div>
    </div>
  )
}
