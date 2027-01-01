import { useState, useMemo, useEffect } from 'react'
import { formatCurrency } from '@/utils'

// Boiler Upgrade Scheme (England and Wales): £7,500 towards an air or ground source heat pump,
// plus £1,500 until March 2027 where the home is off the gas grid and heated by oil or LPG.
// https://www.gov.uk/apply-boiler-upgrade-scheme/what-you-can-get
const BUS_GRANT = 7500
// Ofgem installer guidance v5.1: the uplift runs from 21 July 2026 until 31 March 2027
const UPLIFT_ENDS = Date.parse('2027-04-01')
// No VAT on domestic electricity in Great Britain from 1 October 2026 to 30 June 2027
const ELEC_VAT_RETURNS = Date.parse('2027-07-01')

// Default fuel prices in pence per kWh of fuel.
// Heating oil: BoilerJuice UK average kerosene 94.68p per litre excluding VAT, 2 Dec 2026 (1,000 litres),
// 99.4p including 5% VAT, at about 10.35 kWh per litre = 9.6p/kWh. https://www.boilerjuice.com/heating-oil-prices/
// LPG: average 95p per litre in September 2026 (Sutherland Tables, quoted by Which? and Uswitch), at 7.1 kWh per litre = 13.4p/kWh.
// https://www.uswitch.com/gas-electricity/guides/heating-fuel/
const DEFAULT_OIL = 9.6
const DEFAULT_LPG = 13.4

function busGrant(currentFuel: string, useGrant: boolean, uplift: number) {
  if (!useGrant) return 0
  return BUS_GRANT + (currentFuel === 'oil' || currentFuel === 'lpg' ? uplift : 0)
}

function calculate(houseSize: number, currentFuel: string, boilerEfficiency: number, copASHP: number, elecRate: number, gasRate: number, oilRate: number, lpgRate: number, installCost: number, useGrant: boolean, uplift: number) {
  // Houses in England and Wales used a median 104.9 kWh of gas per m² in 2024 (DESNZ NEED, June 2026, table 1.2).
  // At 85% boiler efficiency that is about 90 kWh of heat per m² a year.
  const heatDemand = houseSize * 90

  const fuelRates: Record<string, number> = { gas: gasRate, oil: oilRate, electric: elecRate, lpg: lpgRate }
  const currentRate = fuelRates[currentFuel] ?? gasRate
  // Direct electric heating turns each kWh into a kWh of heat; boiler efficiency only applies to fuel-burning boilers
  const efficiency = currentFuel === 'electric' ? 100 : boilerEfficiency
  const currentCost = (heatDemand / (efficiency / 100)) * (currentRate / 100)

  // Heat pump cost
  const heatPumpElec = heatDemand / copASHP
  const heatPumpCost = heatPumpElec * (elecRate / 100)

  // The grant is deducted from the installer's price, so it can never exceed it
  const grant = Math.min(busGrant(currentFuel, useGrant, uplift), installCost)
  const netInstallCost = installCost - grant

  const annualSaving = currentCost - heatPumpCost

  return { heatDemand, currentCost, heatPumpCost, heatPumpElec, grant, netInstallCost, annualSaving }
}

// Payback counts only the extra spend: the net heat pump cost after the grant, less any boiler
// replacement the household would otherwise have paid for. A negative extra cost means the heat
// pump is cheaper to install than the boiler it replaces.
function paybackFigures(annualSaving: number, netInstallCost: number, boilerAvoided: number) {
  const extraCost = netInstallCost - Math.max(boilerAvoided, 0)
  const payback = annualSaving > 0 ? Math.max(extraCost, 0) / annualSaving : 0
  const saving10yr = annualSaving * 10 - extraCost
  return { extraCost, payback, saving10yr }
}

const num = (s: string) => parseFloat(s.replace(/[£,\s]/g, ''))

export default function HeatPumpCalculator() {
  const [size, setSize] = useState('90')
  const [fuel, setFuel] = useState('gas')
  const [boilerEff, setBoilerEff] = useState('85')
  const [cop, setCop] = useState('3.0')
  const [elec, setElec] = useState('32.69')
  const [gas, setGas] = useState('10.96')
  const [oil, setOil] = useState(String(DEFAULT_OIL))
  const [installCost, setInstallCost] = useState('12000')
  const [lpg, setLpg] = useState(String(DEFAULT_LPG))
  const [useGrant, setUseGrant] = useState(true)
  const [boilerAvoided, setBoilerAvoided] = useState('0')
  const [used, setUsed] = useState('')
  const [standing, setStanding] = useState('0')
  // The built page may be older than today, so the date is read after the page loads
  const [today, setToday] = useState(0)
  useEffect(() => { setToday(Date.now()) }, [])
  const uplift = today < UPLIFT_ENDS ? 1500 : 0

  const result = useMemo(() => calculate(parseFloat(size)||0, fuel, parseFloat(boilerEff)||85, parseFloat(cop)||3, parseFloat(elec)||32.69, parseFloat(gas)||10.96, parseFloat(oil)||DEFAULT_OIL, parseFloat(lpg)||DEFAULT_LPG, parseFloat(installCost.replace(/[£,\s]/g, ''))||0, useGrant, uplift), [size, fuel, boilerEff, cop, elec, gas, oil, lpg, installCost, useGrant, uplift])
  const boilerAvoidedValue = parseFloat(boilerAvoided.replace(/[£,\s]/g, '')) || 0

  // Costs scale with heat demand, so a yearly figure from the bill replaces the floor-area estimate
  const usedKwh = Math.max(num(used) || 0, 0)
  const efficiency = fuel === 'electric' ? 1 : num(boilerEff) / 100
  const factor = usedKwh > 0 && result.heatDemand > 0 ? (usedKwh * efficiency) / result.heatDemand : 1
  // Leaving gas altogether also ends the gas standing charge
  const standingYear = fuel === 'gas' ? (Math.max(num(standing) || 0, 0) * 365) / 100 : 0
  const currentCost = result.currentCost * factor + standingYear
  const heatPumpCost = result.heatPumpCost * factor
  const annualSaving = currentCost - heatPumpCost
  const pb = useMemo(() => paybackFigures(annualSaving, result.netInstallCost, boilerAvoidedValue), [annualSaving, result, boilerAvoidedValue])
  const savingWithVat = (fuel === 'electric' ? currentCost * 1.05 : currentCost) - heatPumpCost * 1.05

  const fuelRate = { gas, oil, lpg, electric: elec }[fuel] ?? gas
  let message = ''
  if (!(num(size) >= 10 && num(size) <= 1000)) message = 'Enter the floor area in square metres, from 10 to 1,000.'
  else if (fuel !== 'electric' && !(num(boilerEff) >= 40 && num(boilerEff) <= 100)) message = 'Enter a boiler efficiency from 40 to 100%.'
  else if (!(num(cop) >= 1 && num(cop) <= 7)) message = 'Enter a heat pump COP from 1 to 7. Most air source heat pumps manage 2.5 to 4.'
  else if (!(num(elec) >= 2 && num(elec) <= 150) || !(num(fuelRate) >= 2 && num(fuelRate) <= 150)) message = 'Enter energy prices in pence per kWh: 26 for 26p, not 0.26.'
  else if (!(num(installCost) > 0)) message = 'Enter the installation cost before any grant.'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">House Size (m²)</label><input type="number" min="20" max="500" value={size} onChange={(e) => setSize(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="House Size (m²)" /><p className="text-xs text-muted-foreground mt-1">Heat demand assumed at 90 kWh per m² a year, about what a typical gas-heated house uses</p></div>
        <div><label className="block text-sm font-medium mb-2">Current Heating</label><select value={fuel} onChange={(e) => setFuel(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Current Heating"><option value="gas">Gas Boiler</option><option value="oil">Oil Boiler</option><option value="electric">Electric Heating</option><option value="lpg">LPG Boiler</option></select></div>
        {fuel !== 'electric' && <div><label className="block text-sm font-medium mb-2">Boiler Efficiency (%)</label><input type="number" min="50" max="100" value={boilerEff} onChange={(e) => setBoilerEff(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Boiler Efficiency (%)" /></div>}
        <div><label className="block text-sm font-medium mb-2">Heat Pump COP</label><input type="number" min="2" max="5" step="0.1" value={cop} onChange={(e) => setCop(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Heat Pump COP" /></div>
        <div><label className="block text-sm font-medium mb-2">Electricity (p/kWh)</label><input type="number" min="0" step="0.1" value={elec} onChange={(e) => setElec(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Electricity (p/kWh)" /></div>
        {fuel === 'gas' && <div><label className="block text-sm font-medium mb-2">Gas (p/kWh)</label><input type="number" min="0" step="0.1" value={gas} onChange={(e) => setGas(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Gas (p/kWh)" /></div>}
        {fuel === 'oil' && <div><label className="block text-sm font-medium mb-2">Heating Oil (p/kWh)</label><input type="number" min="0" step="0.1" value={oil} onChange={(e) => setOil(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Heating Oil (p/kWh)" /><p className="text-xs text-muted-foreground mt-1">Kerosene at 99.4p a litre is about 9.6p/kWh (BoilerJuice, 2 December 2026, 1,000 litres including VAT)</p></div>}
        {fuel === 'lpg' && <div><label className="block text-sm font-medium mb-2">LPG (p/kWh)</label><input type="number" min="0" step="0.1" value={lpg} onChange={(e) => setLpg(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="LPG (p/kWh)" /><p className="text-xs text-muted-foreground mt-1">Average for September 2026 (Sutherland Tables), about 95p a litre. Enter the rate from your own supplier</p></div>}
        <div><label htmlFor="hp-used" className="block text-sm font-medium mb-2">Energy used a year (kWh)</label><input id="hp-used" type="text" inputMode="numeric" value={used} onChange={(e) => setUsed(e.target.value)} placeholder="Optional" className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /><p className="text-xs text-muted-foreground mt-1">{fuel === 'oil' ? 'Optional: replaces the floor-area estimate. A litre of heating oil is about 10.35 kWh' : fuel === 'electric' ? 'Optional: heating and hot water only. Replaces the floor-area estimate' : 'Optional: from your bill. Replaces the floor-area estimate'}</p></div>
        {fuel === 'gas' && <div><label htmlFor="hp-standing" className="block text-sm font-medium mb-2">Gas standing charge saved (p/day)</label><input id="hp-standing" type="text" inputMode="decimal" value={standing} onChange={(e) => setStanding(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /><p className="text-xs text-muted-foreground mt-1">From your bill, if you would stop using gas. Leave 0 if you will still cook with it</p></div>}
        <div><label className="block text-sm font-medium mb-2">Installation Cost</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={installCost} onChange={(e) => setInstallCost(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Installation Cost" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Boiler replacement cost avoided (£)</label><input type="text" inputMode="numeric" value={boilerAvoided} onChange={(e) => setBoilerAvoided(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Boiler replacement cost avoided (£)" /><p className="text-xs text-muted-foreground mt-1">Optional: what a new boiler would cost if yours needs replacing anyway</p></div>
      </div>

      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={useGrant} onChange={(e) => setUseGrant(e.target.checked)} className="h-5 w-5 rounded border-border" aria-label="Deduct Boiler Upgrade Scheme grant" /><span className="text-sm">Deduct the Boiler Upgrade Scheme grant, England and Wales ({uplift > 0 ? '£7,500, or £9,000 until 31 March 2027 for homes on oil or LPG with no mains gas connection' : '£7,500'}). Scotland has its own grant of up to £7,500.</span></label>

      {message && <p className="text-sm text-destructive" role="alert">{message}</p>}

      {!message && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Current Heating Cost</p><p className="text-xl font-bold text-destructive">{formatCurrency(currentCost)}/yr</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Heat Pump Cost</p><p className="text-xl font-bold text-green-700 dark:text-green-400">{formatCurrency(heatPumpCost)}/yr</p></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Annual Saving</p><p className="text-lg font-bold text-primary">{formatCurrency(annualSaving)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Payback Period</p><p className="text-lg font-bold">{annualSaving <= 0 ? 'Never at these rates' : pb.extraCost <= 0 ? 'Immediate' : `${pb.payback.toFixed(1)} years`}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">10-Year Net Saving</p><p className={`text-lg font-bold ${pb.saving10yr > 0 ? 'text-green-600' : 'text-destructive'}`}>{formatCurrency(pb.saving10yr)}</p></div>
          </div>
          <p className="text-xs text-muted-foreground">
            {result.grant > 0
              ? `Payback and the 10-year figure use the net installation cost of ${formatCurrency(result.netInstallCost)}, after the ${formatCurrency(result.grant)} Boiler Upgrade Scheme grant`
              : `Payback and the 10-year figure use the full installation cost of ${formatCurrency(result.netInstallCost)}, with no grant deducted`}
            {boilerAvoidedValue > 0
              ? `, less the ${formatCurrency(boilerAvoidedValue)} boiler replacement you would otherwise pay for: ${pb.extraCost >= 0 ? `${formatCurrency(pb.extraCost)} extra` : `${formatCurrency(-pb.extraCost)} less than the boiler`}.`
              : '.'}
          </p>
          {pb.payback > 20 && <p className="text-xs text-muted-foreground">A well-maintained heat pump lasts around 20 years, so at these prices lower bills alone would not repay it.</p>}
          {today < ELEC_VAT_RETURNS && <p className="text-xs text-muted-foreground">Electricity in Great Britain has no VAT until 30 June 2027. With 5% added back to the price above, the heat pump would {savingWithVat >= 0 ? `save ${formatCurrency(savingWithVat)}` : `cost ${formatCurrency(-savingWithVat)} more`} a year.</p>}
        </div>
      )}
    </div>
  )
}
